import { promises as fs, createReadStream, type ReadStream } from 'fs';
import path from 'path';
import { NextRequest, NextResponse } from 'next/server';
import {
  CLASSROOMS_DIR,
  classroomMediaMimeType,
  isValidClassroomId,
} from '@/lib/server/classroom-storage';
import { parseRangeHeader } from '@/lib/server/http-range';
import { isPersonalInstallationOwner } from '@/lib/server/identity';
import { withRequestOwner } from '@/lib/server/identity/with-owner';
import { readStageAccessIncludingDeleted } from '@/lib/server/stage-access';
import { createLogger } from '@/lib/logger';

const log = createLogger('ClassroomMedia');

const SUCCESS_CACHE_HEADERS = {
  'Cache-Control': 'private, max-age=300, must-revalidate',
} as const;
const ERROR_CACHE_HEADERS = { 'Cache-Control': 'private, no-store' } as const;

/** Bridge a fs ReadStream into a web ReadableStream, propagating errors and cancel. */
function toWebStream(stream: ReadStream): ReadableStream {
  return new ReadableStream({
    start(controller) {
      stream.on('data', (chunk: Buffer | string) => controller.enqueue(chunk));
      stream.on('end', () => controller.close());
      stream.on('error', (err) => controller.error(err));
    },
    cancel() {
      stream.destroy();
    },
  });
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ classroomId: string; path: string[] }> },
) {
  return withRequestOwner(req, async (principal, responseHeaders) => {
    const withOwnerHeaders = (headers: Record<string, string>) => {
      const merged = new Headers(headers);
      for (const [k, v] of responseHeaders.entries()) merged.append(k, v);
      return merged;
    };

    const { classroomId, path: pathSegments } = await params;

    // Validate classroomId
    if (!isValidClassroomId(classroomId)) {
      return NextResponse.json(
        { error: 'Invalid classroom ID' },
        { status: 400, headers: withOwnerHeaders(ERROR_CACHE_HEADERS) },
      );
    }

    // Validate path segments — no traversal
    const joined = pathSegments.join('/');
    if (joined.includes('..') || pathSegments.some((s) => s.includes('\0'))) {
      return NextResponse.json(
        { error: 'Invalid path' },
        { status: 400, headers: withOwnerHeaders(ERROR_CACHE_HEADERS) },
      );
    }

    // Only allow media/ and audio/ subdirectories
    const subDir = pathSegments[0];
    if (subDir !== 'media' && subDir !== 'audio') {
      return NextResponse.json(
        { error: 'Invalid path' },
        { status: 404, headers: withOwnerHeaders(ERROR_CACHE_HEADERS) },
      );
    }

    const filePath = path.join(CLASSROOMS_DIR, classroomId, ...pathSegments);
    const resolvedBase = path.resolve(CLASSROOMS_DIR, classroomId);

    try {
      const access = await readStageAccessIncludingDeleted(classroomId);
      if (access !== null) {
        if (access.deletedAt !== null || (access.ownerId !== principal.ownerId && !access.isPublic)) {
          return NextResponse.json(
            { error: 'Not found' },
            { status: 404, headers: withOwnerHeaders(ERROR_CACHE_HEADERS) },
          );
        }
      } else if (
        process.env.VEXABOARD_DEPLOYMENT_MODE?.trim().toLowerCase() === 'public' &&
        !isPersonalInstallationOwner(principal)
      ) {
        return NextResponse.json(
          { error: 'Not found' },
          { status: 404, headers: withOwnerHeaders(ERROR_CACHE_HEADERS) },
        );
      }

      // Resolve symlinks and verify the real path stays within the classroom dir
      const realPath = await fs.realpath(filePath);
      if (!realPath.startsWith(resolvedBase + path.sep) && realPath !== resolvedBase) {
        return NextResponse.json(
          { error: 'Not found' },
          { status: 404, headers: withOwnerHeaders(ERROR_CACHE_HEADERS) },
        );
      }

      const stat = await fs.stat(realPath);
      if (!stat.isFile()) {
        return NextResponse.json(
          { error: 'Not found' },
          { status: 404, headers: withOwnerHeaders(ERROR_CACHE_HEADERS) },
        );
      }

      const ext = path.extname(realPath).toLowerCase();
      const contentType = classroomMediaMimeType(ext) ?? 'application/octet-stream';

      // Range requests enable progressive playback and seeking for hosted media
      // (e.g. <video> streams the moov atom first, then fetches on seek).
      const range = parseRangeHeader(req.headers.get('range'), stat.size);

      if (range.kind === 'unsatisfiable') {
        return new NextResponse(null, {
          status: 416,
          headers: withOwnerHeaders({
            ...ERROR_CACHE_HEADERS,
            'Content-Range': `bytes */${stat.size}`,
          }),
        });
      }

      if (range.kind === 'range') {
        const stream = createReadStream(realPath, { start: range.start, end: range.end });
        return new NextResponse(toWebStream(stream), {
          status: 206,
          headers: withOwnerHeaders({
            ...SUCCESS_CACHE_HEADERS,
            'Content-Type': contentType,
            'Content-Length': String(range.end - range.start + 1),
            'Content-Range': `bytes ${range.start}-${range.end}/${stat.size}`,
            'Accept-Ranges': 'bytes',
          }),
        });
      }

      // Stream the file to avoid loading large videos into memory
      return new NextResponse(toWebStream(createReadStream(realPath)), {
        status: 200,
        headers: withOwnerHeaders({
          ...SUCCESS_CACHE_HEADERS,
          'Content-Type': contentType,
          'Content-Length': String(stat.size),
          'Accept-Ranges': 'bytes',
        }),
      });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        return NextResponse.json(
          { error: 'Not found' },
          { status: 404, headers: withOwnerHeaders(ERROR_CACHE_HEADERS) },
        );
      }
      log.error(
        `Classroom media serving failed [classroomId=${classroomId}, path=${joined}]:`,
        error,
      );
      return NextResponse.json(
        { error: 'Internal error' },
        { status: 500, headers: withOwnerHeaders(ERROR_CACHE_HEADERS) },
      );
    }
  });
}
