import {
  Component, Input, OnChanges, SimpleChanges,
  inject, signal, ElementRef, ViewChild, AfterViewChecked, PLATFORM_ID
} from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ServiceRequestService, RequestComment } from '../../../services/service-request.service';
import { AuthService } from '../../../services/auth.service';
import { environment } from '../../../environment/environment';

@Component({
  selector: 'app-chat-panel',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './chat-panel.component.html',
})
export class ChatPanelComponent implements OnChanges, AfterViewChecked {
  @Input() requestId!: number;
  /** If false, the panel renders read-only with no input box */
  @Input() canComment = true;

  @ViewChild('msgEnd') private msgEnd!: ElementRef;

  requestService = inject(ServiceRequestService);
  authService    = inject(AuthService);
  platformId     = inject(PLATFORM_ID);
  apiUrl         = environment.apiUrl;

  comments   = signal<RequestComment[]>([]);
  isLoading  = signal(false);
  isSending  = signal(false);
  newMessage = '';
  attachedFile: File | null = null;
  attachPreview: string | null = null;

  /** Current user's full name decoded from the JWT */
  get currentUserName(): string {
    return this.authService.getUserFullName() ?? '';
  }

  private shouldScroll = false;

  ngOnChanges(changes: SimpleChanges) {
    if (changes['requestId'] && this.requestId) {
      this.loadComments();
    }
  }

  ngAfterViewChecked() {
    if (this.shouldScroll) {
      this.scrollToBottom();
      this.shouldScroll = false;
    }
  }

  loadComments() {
    if (!isPlatformBrowser(this.platformId)) return;
    this.isLoading.set(true);
    this.requestService.getComments(this.requestId).subscribe({
      next: c => {
        this.comments.set(c);
        this.isLoading.set(false);
        this.shouldScroll = true;
      },
      error: () => this.isLoading.set(false)
    });
  }

  onFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const file  = input.files?.[0] ?? null;
    this.attachedFile = file;
    if (file && file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = e => this.attachPreview = e.target?.result as string;
      reader.readAsDataURL(file);
    } else {
      this.attachPreview = null;
    }
  }

  removeAttachment() {
    this.attachedFile  = null;
    this.attachPreview = null;
  }

  sendMessage() {
    if ((!this.newMessage.trim() && !this.attachedFile) || this.isSending()) return;
    this.isSending.set(true);

    this.requestService.addComment(this.requestId, this.newMessage, this.attachedFile).subscribe({
      next: () => {
        this.newMessage    = '';
        this.attachedFile  = null;
        this.attachPreview = null;
        this.isSending.set(false);
        this.loadComments();
      },
      error: () => this.isSending.set(false)
    });
  }

  isOwn(comment: RequestComment): boolean {
    return comment.userName === this.currentUserName;
  }

  isImage(url?: string | null): boolean {
    if (!url) return false;
    return /\.(png|jpe?g|gif|webp|svg)$/i.test(url);
  }

  avatarInitial(name: string): string {
    return name?.trim().charAt(0).toUpperCase() ?? '?';
  }

  avatarColor(name: string): string {
    const colors = [
      'bg-purple-500','bg-blue-500','bg-emerald-500','bg-rose-500',
      'bg-amber-500','bg-cyan-500','bg-fuchsia-500','bg-teal-500'
    ];
    let hash = 0;
    for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
    return colors[Math.abs(hash) % colors.length];
  }

  formatTime(iso: string): string {
    return new Date(iso).toLocaleString('en-US', {
      month: 'short', day: 'numeric',
      hour: '2-digit', minute: '2-digit', hour12: true
    });
  }

  resolveUrl(url: string): string {
    if (url.startsWith('http')) return url;
    return this.apiUrl + url;
  }

  private scrollToBottom() {
    try { this.msgEnd?.nativeElement?.scrollIntoView({ behavior: 'smooth' }); } catch {}
  }

  onEnter(event: KeyboardEvent) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.sendMessage();
    }
  }
}
