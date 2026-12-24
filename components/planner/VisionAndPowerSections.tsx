'use client';

import React from 'react';
import type { PlannerCategory, PlannerCategorySection, PlannerItem, PlannerItemType, PlannerTask } from './types';
import VisionBoardAndActionPlan from './VisionBoardAndActionPlan';
import PowerWordsAndDiamondPeople from './PowerWordsAndDiamondPeople';

interface Props {
  section: 'vision_plan' | 'words_diamond';
  visionSubView?: 'vision' | 'action_plan' | 'goal';
  wordsSubView?: 'word' | 'diamond_person';
  token?: string;
  items: PlannerItem[];
  categories?: PlannerCategory[];
  tasks?: PlannerTask[];
  onSaveItem: (payload: {
    id?: string;
    itemType: PlannerItemType;
    title: string;
    category?: string;
    data?: Record<string, any>;
  }) => Promise<PlannerItem | null>;
  onDeleteItem: (id: string) => Promise<void>;
  onSaveTask?: (
    payload: Partial<PlannerTask> & { title: string; dueDate: string; dueTime: string }
  ) => Promise<PlannerTask | null>;
  onTaskAction?: (task: PlannerTask, action: 'complete' | 'reopen') => Promise<void>;
  onDeleteTask?: (id: string) => Promise<void>;
  onOpenCategoryManager?: (section: PlannerCategorySection) => void;
}

export default function VisionAndPowerSections({
  section,
  visionSubView = 'vision',
  wordsSubView = 'word',
  token = '',
  items,
  categories = [],
  tasks = [],
  onSaveItem,
  onDeleteItem,
  onSaveTask,
  onTaskAction,
  onDeleteTask,
  onOpenCategoryManager,
}: Props) {
  if (section === 'vision_plan') {
    return (
      <VisionBoardAndActionPlan
        token={token}
        items={items}
        categories={categories}
        tasks={tasks}
        initialSubView={visionSubView}
        onSaveItem={onSaveItem}
        onDeleteItem={onDeleteItem}
        onSaveTask={onSaveTask || (async () => null)}
        onTaskAction={onTaskAction || (async () => {})}
        onDeleteTask={onDeleteTask || (async () => {})}
        onOpenCategoryManager={onOpenCategoryManager}
      />
    );
  }

  return (
    <PowerWordsAndDiamondPeople
      token={token}
      items={items}
      categories={categories}
      tasks={tasks}
      initialTab={wordsSubView}
      onSaveItem={onSaveItem}
      onDeleteItem={onDeleteItem}
      onSaveTask={onSaveTask || (async () => null)}
      onTaskAction={onTaskAction || (async () => {})}
      onDeleteTask={onDeleteTask || (async () => {})}
      onOpenCategoryManager={onOpenCategoryManager}
    />
  );
}
