import { NextRequest, NextResponse } from 'next/server';
import {
  deleteBunnyRecipe,
  getBunnyRecipeById,
  updateBunnyRecipe,
} from '@/lib/bunnyRitucharyaRepository';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const recipe = await getBunnyRecipeById(params.id);
    if (!recipe) {
      return NextResponse.json({ success: false, error: 'Recipe not found' }, { status: 404 });
    }
    return NextResponse.json({ success: true, recipe });
  } catch (error) {
    console.error('Error fetching Bunny recipe:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch recipe' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const data = await request.json();
    const recipe = await updateBunnyRecipe(params.id, data);
    if (!recipe) {
      return NextResponse.json({ success: false, error: 'Recipe not found' }, { status: 404 });
    }
    return NextResponse.json({ success: true, message: 'Recipe updated', recipe });
  } catch (error) {
    console.error('Error updating Bunny recipe:', error);
    return NextResponse.json({ success: false, error: 'Failed to update recipe' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const deleted = await deleteBunnyRecipe(params.id);
    if (!deleted) {
      return NextResponse.json({ success: false, error: 'Recipe not found' }, { status: 404 });
    }
    return NextResponse.json({ success: true, message: 'Recipe deleted' });
  } catch (error) {
    console.error('Error deleting Bunny recipe:', error);
    return NextResponse.json({ success: false, error: 'Failed to delete recipe' }, { status: 500 });
  }
}
