import { RenderMode, ServerRoute } from '@angular/ssr';

export const serverRoutes: ServerRoute[] = [

  {
    path: 'dashboard/reports/user/:userId',
    renderMode: RenderMode.Server
  },

  {
    path: 'agreements/fill/:id',
    renderMode: RenderMode.Server
  }, 
  {
    path: 'agreements/admin/templates/:id/configure',
    renderMode: RenderMode.Server
  },
  {
    path: 'careers/dashboard/management/:section',
    renderMode: RenderMode.Server
  },
  {
    path: '**',
    renderMode: RenderMode.Prerender
  }
];

