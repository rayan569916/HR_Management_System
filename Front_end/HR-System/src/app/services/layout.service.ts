import { Injectable, signal } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class LayoutService {
  isSidebarOpen = signal(true);

  toggleSidebar() {
    this.isSidebarOpen.update(state => !state);
  }

  setSidebarOpen(isOpen: boolean) {
    this.isSidebarOpen.set(isOpen);
  }
}
