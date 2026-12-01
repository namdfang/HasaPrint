import { Breadcrumb } from '@/components/compat';
import React from 'react';
import { Link } from 'react-router-dom';
import { PATHS } from '../../constants/paths';
import type { BreadCrumbItem } from '../../types';

const items: BreadCrumbItem[] = [
  {
    path: PATHS.HOME,
    title: 'Home',
  },
];

function itemRender(currentRoute: any, params: any, items: string | any[]) {
  const isLast = currentRoute?.title === items[items.length - 1]?.title;

  if (isLast)
    return <span className="font-medium text-sm text-ink-primary">{currentRoute.title}</span>;

  return (
    <Link to={`${currentRoute.path}`} className="font-medium text-sm text-ink-tertiary hover:text-primary-500 transition-colors">
      {currentRoute.title}
    </Link>
  );
}

export default function BreadCrumb({ itemsProps = [] }: { itemsProps?: BreadCrumbItem[] }) {
  return (
    <Breadcrumb
      itemRender={itemRender}
      items={[...items, ...itemsProps]}
      separator={<span className="text-ink-tertiary/60 text-sm">/</span>}
    />
  );
}
