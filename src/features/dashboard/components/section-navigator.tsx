import { Link } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { NAV_ITEMS } from '@/lib/navigation';

export function SectionNavigator() {
  const items = NAV_ITEMS.filter((i) => i.adminOnly && i.path !== '/');

  return (
    <Card className="rounded-xl border border-slate-200 bg-surface shadow-card">
      <CardContent className="p-4 sm:p-5">
        <div className="flex items-center justify-between mb-3.5">
          <div>
            <h3 className="text-sm sm:text-base font-semibold text-slate-900">Console Shortcuts</h3>
            <p className="text-xs text-slate-500">Fast access to admin management portals</p>
          </div>
        </div>

        <div className="grid grid-cols-2 min-[480px]:grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2.5">
          {items.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className="group block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2"
            >
              <div className="flex h-full flex-col items-center justify-center gap-2 rounded-xl border border-slate-200/80 bg-slate-50/50 p-3 sm:p-3.5 text-center transition-all duration-150 group-hover:border-slate-300 group-hover:bg-white group-hover:shadow-sm active:scale-[0.98]">
                <span className="flex size-9 items-center justify-center rounded-lg border border-primary-200/60 bg-primary-50 text-primary-700 transition-colors group-hover:bg-primary-100/80 group-hover:text-primary-800">
                  <item.icon className="size-4" aria-hidden />
                </span>
                <span className="text-xs font-medium text-slate-700 transition-colors group-hover:text-slate-900 truncate max-w-full">
                  {item.label}
                </span>
              </div>
            </Link>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
