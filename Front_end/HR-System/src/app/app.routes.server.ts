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

// ✘ [ERROR] The 'agreements/admin/templates/:id/configure' route uses prerendering and includes parameters, but 'getPrerenderParams' is missing. Please define 'getPrerenderParams' function for this route in your server routing configuration or specify a different 'renderMode'.
