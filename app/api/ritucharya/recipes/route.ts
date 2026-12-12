import { NextRequest, NextResponse } from 'next/server';
import { createBunnyRecipe, listBunnyRecipes } from '@/lib/bunnyRitucharyaRepository';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const category = searchParams.get('category');
    const published = searchParams.get('published') === 'true';

    const recipes = await listBunnyRecipes({ category, published });
    return NextResponse.json({ success: true, recipes });
  } catch (error) {
    console.error('Error fetching Bunny recipes:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch recipes' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const data = await request.json();
    const recipe = await createBunnyRecipe(data);

    return NextResponse.json(
      { success: true, message: 'Recipe created successfully', recipe },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error creating Bunny recipe:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to create recipe' },
      { status: 500 }
    );
  }
}
