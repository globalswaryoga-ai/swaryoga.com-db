import { NextResponse } from 'next/server';
import { bunnyExecute, isBunnyDatabaseConfigured } from '@/lib/bunnyDatabase';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const configured = isBunnyDatabaseConfigured();
    let bunnyOk = false;
    if (configured) {
      await bunnyExecute('SELECT 1');
      bunnyOk = true;
    }

    return NextResponse.json({
      success: bunnyOk,
      timestamp: new Date().toISOString(),
      databaseMode: 'bunny_only',
      hosting: 'hetzner',
      bunnyDatabase: {
        status: bunnyOk ? 'Connected' : 'Not configured',
      },
      environment: {
        nodeEnv: process.env.NODE_ENV,
        apiUrl: process.env.NEXT_PUBLIC_API_URL
      }
    });
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({
      success: false,
      error: errorMsg,
      databaseMode: 'bunny_only',
      hosting: 'hetzner',
      bunnyDatabase: {
        status: 'Error',
        error: errorMsg
      }
    }, { status: 500 });
  }
}
