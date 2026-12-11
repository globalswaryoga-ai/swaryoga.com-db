import { NextRequest, NextResponse } from 'next/server';
import { handleCrmError } from '@/lib/crm-handlers';
import {
  getProgram,
  updateProgram,
  getProgramVideoByDate,
  insertProgramVideo,
  updateProgramVideo,
  getProgramVideoById,
  deleteProgramVideo,
  bulkUpsertProgramVideos,
  bulkDeleteProgramVideos,
} from '@/lib/bunnySadhanaRepository';

export const dynamic = 'force-dynamic';

function isValidUrl(url: string): boolean {
  if (!url) return false;
  try {
    const u = new URL(url);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

function isValidDate(date: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && !isNaN(new Date(date).getTime());
}

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { date, dates, title, videoUrl, hlsUrl, order } = await request.json();

    const targetDates: string[] = Array.isArray(dates) && dates.length > 0
      ? Array.from(new Set(dates.map((d: unknown) => String(d).trim()).filter(Boolean)))
      : (date ? [String(date).trim()] : []);

    if (targetDates.length === 0) {
      return NextResponse.json({ error: 'Date or dates array is required (format: YYYY-MM-DD)' }, { status: 400 });
    }
    if (targetDates.length > 366) {
      return NextResponse.json({ error: 'Maximum 366 dates per request' }, { status: 400 });
    }
    const invalidDate = targetDates.find((d) => !isValidDate(d));
    if (invalidDate) {
      return NextResponse.json({ error: `Invalid date format (${invalidDate}). Use YYYY-MM-DD` }, { status: 400 });
    }
    if (!videoUrl && !hlsUrl) {
      return NextResponse.json({ error: 'At least one URL (Player URL or HLS URL) is required' }, { status: 400 });
    }
    if (videoUrl && !isValidUrl(videoUrl)) {
      return NextResponse.json({ error: 'Player URL must be a valid HTTP(S) URL' }, { status: 400 });
    }
    if (hlsUrl && !isValidUrl(hlsUrl)) {
      return NextResponse.json({ error: 'HLS URL must be a valid HTTP(S) URL' }, { status: 400 });
    }

    const program = await getProgram(params.id);
    if (!program) {
      return NextResponse.json({ error: 'Program not found' }, { status: 404 });
    }

    const updateData = {
      title: title ? String(title).slice(0, 150) : '',
      order: order !== undefined ? parseInt(order) : undefined,
      videoUrl: videoUrl ? String(videoUrl) : '',
      hlsUrl: hlsUrl ? String(hlsUrl) : '',
    };

    if (targetDates.length === 1) {
      const singleDate = targetDates[0];
      const existingVideo = await getProgramVideoByDate(program.id, singleDate);
      if (existingVideo) {
        await updateProgramVideo(existingVideo.id, updateData);
      } else {
        await insertProgramVideo({
          programId: program.id,
          date: singleDate,
          ...updateData,
        });
      }
    } else {
      await bulkUpsertProgramVideos(program.id, targetDates, updateData);
    }

    // Also update the program's videoCalendar field for live API compatibility
    const calendarEntry: any = {
      title: updateData.title,
    };
    if (updateData.videoUrl) calendarEntry.videoUrl = updateData.videoUrl;
    if (updateData.hlsUrl) calendarEntry.hlsUrl = updateData.hlsUrl;

    const videoCalendar = { ...(program.videoCalendar || {}) };
    for (const d of targetDates) {
      videoCalendar[d] = { ...calendarEntry };
    }

    await updateProgram(program.id, { videoCalendar });

    return NextResponse.json({ success: true, count: targetDates.length, dates: targetDates });
  } catch (error) {
    return handleCrmError(error, 'POST sadhana-programs/[id]/videos');
  }
}

export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const url = new URL(request.url);
    const videoId = url.searchParams.get('videoId');
    const date = url.searchParams.get('date');
    const datesParam = url.searchParams.get('dates');

    const program = await getProgram(params.id);
    if (!program) {
      return NextResponse.json({ error: 'Program not found' }, { status: 404 });
    }

    if (videoId) {
      const video = await getProgramVideoById(videoId);
      await deleteProgramVideo(videoId);
      if (video) {
        const videoCalendar = { ...(program.videoCalendar || {}) };
        delete videoCalendar[video.date];
        await updateProgram(program.id, { videoCalendar });
      }
    } else if (datesParam) {
      const targetDates = Array.from(new Set(datesParam.split(',').map((d) => d.trim()).filter(isValidDate)));
      if (targetDates.length === 0) {
        return NextResponse.json({ error: 'No valid dates provided' }, { status: 400 });
      }
      await bulkDeleteProgramVideos(program.id, targetDates);
      const videoCalendar = { ...(program.videoCalendar || {}) };
      for (const d of targetDates) {
        delete videoCalendar[d];
      }
      await updateProgram(program.id, { videoCalendar });
    } else if (date) {
      const video = await getProgramVideoByDate(program.id, date);
      if (video) {
        await deleteProgramVideo(video.id);
        const videoCalendar = { ...(program.videoCalendar || {}) };
        delete videoCalendar[date];
        await updateProgram(program.id, { videoCalendar });
      }
    } else {
      return NextResponse.json({ error: 'videoId, date, or dates required' }, { status: 400 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    return handleCrmError(error, 'DELETE sadhana-programs/[id]/videos');
  }
}
