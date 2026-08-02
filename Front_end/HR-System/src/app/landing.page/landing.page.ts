import { Component, HostListener, inject, OnInit, signal, PLATFORM_ID, Inject } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { Router } from '@angular/router';

interface FeatureConfig {
  eyebrow: string;
  heading: string;
  description: string;
  gradientFrom: string;
  gradientVia: string;
  gradientTo: string;
  reverse: boolean;
  mockup: 'construction' | 'cargo' | 'manpower' | 'it';
  image: string;
}

@Component({
  selector: 'app-landing-page',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './landing.page.html',
  styleUrl: './landing.page.css',
})
export class LandingPageComponent implements OnInit {
  particles = Array.from({ length: 25 }).map(() => ({
    size: Math.random() * 4 + 2,
    left: Math.random() * 100,
    top: Math.random() * 100,
    delay: `${Math.random() * 5}s`
  }));
  isMobile = false;
  mobileMenuOpen = signal(false);
  router = inject(Router);
  constructor(
    @Inject(PLATFORM_ID) private platformId: Object
  ) { }



  ngOnInit() {
    this.checkScreenSize();
  }
  @HostListener('window:resize')
  onResize(): void {
    this.checkScreenSize();
  }

  checkScreenSize(): void {
    if (isPlatformBrowser(this.platformId)) {
      this.isMobile = window.innerWidth <= 768;
    }
  }
  toggleMenu() {
    this.mobileMenuOpen.update(v => !v);
  }

  scrollTo(elementId: string): void {
    const element = document.getElementById(elementId);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }
  openWebsite(): void {
    window.location.href = 'https://www.captainhabib.com/';
  }

  // Internal configuration for all sections (No inputs)
  features: FeatureConfig[] = [

    {
      eyebrow: 'IT Services',
      heading: 'Infrastructure that keeps operations running',
      description: 'Network setup, enterprise software, project management systems, and on-site IT support — built to keep construction sites, logistics hubs, and offices connected.',
      gradientFrom: 'from-[#11998e]',
      gradientVia: 'via-[#26b185]',
      gradientTo: 'to-[#38ef7d]',
      reverse: true,
      mockup: 'it',
      image: '/videos/it.mp4'
    },
    {
      eyebrow: 'Construction',
      heading: 'We build what your vision demands',
      description: 'From residential towers to industrial facilities, our construction division handles design, engineering, and execution with certified safety standards and on-time delivery across every project size.',
      gradientFrom: 'from-[#6b63d1]',
      gradientVia: 'via-[#4d7ca6]',
      gradientTo: 'to-[#2ca073]',
      reverse: false,
      mockup: 'construction',
      image: '/videos/const.mp4'
    },
    {
      eyebrow: 'Cargo',
      heading: 'Your goods, moving without friction',
      description: 'Air, sea, and land freight solutions with real-time tracking and customs handling. We move materials and equipment across borders so your supply chain never stalls.',
      gradientFrom: 'from-[#b3408a]',
      gradientVia: 'via-[#7d4594]',
      gradientTo: 'to-[#454c9e]',
      reverse: true,
      mockup: 'cargo',
      image: '/icons/cargo.jpg'
    },
    {
      eyebrow: 'Manpower',
      heading: 'Skilled people, ready when you need them',
      description: 'Certified laborers, engineers, technicians, and site supervisors sourced, vetted, and deployed fast — for short-term projects or long-term staffing contracts.',
      gradientFrom: 'from-[#4e54c8]',
      gradientVia: 'via-[#6c63ff]',
      gradientTo: 'to-[#8f94fb]',
      reverse: false,
      mockup: 'manpower',
      image: '/icons/manpower.jpg'
    }
  ];

}