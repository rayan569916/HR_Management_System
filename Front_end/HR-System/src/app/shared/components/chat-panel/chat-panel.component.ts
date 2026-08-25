import {
  Component,
  Input,
  OnChanges,
  SimpleChanges,
  inject,
  signal,
  ElementRef,
  ViewChild,
  PLATFORM_ID,
} from '@angular/core';

import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';

import {
  ServiceRequestService,
  RequestComment,
} from '../../../services/service-request.service';

import { AuthService } from '../../../services/auth.service';

import { environment } from '../../../environment/environment';

@Component({
  selector: 'app-chat-panel',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './chat-panel.component.html',
})
export class ChatPanelComponent implements OnChanges {

  // ============================================================
  // INPUTS
  // ============================================================

  @Input() requestId!: number;

  /**
   * If false, the chat becomes read-only
   * and the composer will not be displayed.
   */
  @Input() canComment = true;


  // ============================================================
  // VIEW REFERENCES
  // ============================================================

  /**
   * Main scrollable chat container.
   *
   * This is preferred over scrollIntoView() because it prevents
   * the entire page from being moved when the chat is scrolled.
   */
  @ViewChild('messageContainer')
  private messageContainer?: ElementRef<HTMLElement>;


  /**
   * Bottom anchor.
   *
   * Kept as a fallback and can also be useful for future
   * intersection-observer based functionality.
   */
  @ViewChild('msgEnd')
  private msgEnd?: ElementRef<HTMLElement>;


  // ============================================================
  // SERVICES
  // ============================================================

  requestService = inject(ServiceRequestService);

  authService = inject(AuthService);

  platformId = inject(PLATFORM_ID);

  apiUrl = environment.apiUrl;


  // ============================================================
  // STATE
  // ============================================================

  comments = signal<RequestComment[]>([]);

  isLoading = signal(false);

  isSending = signal(false);


  /**
   * Current message being composed.
   */
  newMessage = '';


  /**
   * Selected attachment.
   */
  attachedFile: File | null = null;


  /**
   * Image preview for selected attachment.
   */
  attachPreview: string | null = null;


  // ============================================================
  // CURRENT USER
  // ============================================================

  /**
   * Current user's full name decoded from JWT.
   */
  get currentUserName(): string {
    return this.authService.getUserFullName() ?? '';
  }


  // ============================================================
  // LIFECYCLE
  // ============================================================

  ngOnChanges(changes: SimpleChanges): void {

    if (
      changes['requestId'] &&
      this.requestId
    ) {
      this.loadComments();
    }
  }


  // ============================================================
  // LOAD COMMENTS
  // ============================================================

  loadComments(): void {

    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    this.isLoading.set(true);

    this.requestService
      .getComments(this.requestId)
      .subscribe({

        next: (comments) => {

          this.comments.set(comments);

          this.isLoading.set(false);

          /**
           * Angular needs one render cycle to create the
           * message elements before we calculate scrollHeight.
           */
          this.scrollToBottom('auto');
        },

        error: (error) => {

          console.error(
            'Failed to load chat comments:',
            error
          );

          this.isLoading.set(false);
        },
      });
  }


  // ============================================================
  // SEND MESSAGE
  // ============================================================

  sendMessage(): void {

    const message = this.newMessage.trim();

    /**
     * Don't send empty messages unless there is an attachment.
     */
    if (
      (!message && !this.attachedFile) ||
      this.isSending()
    ) {
      return;
    }


    this.isSending.set(true);


    this.requestService
      .addComment(
        this.requestId,
        message,
        this.attachedFile
      )
      .subscribe({

        next: () => {

          // ------------------------------------------
          // Clear composer
          // ------------------------------------------

          this.newMessage = '';

          this.attachedFile = null;

          this.attachPreview = null;


          this.isSending.set(false);


          /**
           * Reload comments so the server response becomes
           * the source of truth.
           *
           * loadComments() will automatically scroll to
           * the latest message.
           */
          this.loadComments();
        },

        error: (error) => {

          console.error(
            'Failed to send message:',
            error
          );

          this.isSending.set(false);
        },
      });
  }


  // ============================================================
  // ENTER KEY HANDLING
  // ============================================================

  /**
   * Textarea behavior:
   *
   * Enter
   *      -> new line
   *
   * Shift + Enter
   *      -> new line
   *
   * Ctrl + Enter
   *      -> send
   *
   * Cmd + Enter
   *      -> send on macOS
   */
  onEnter(event: KeyboardEvent): void {

    if (
      event.key !== 'Enter'
    ) {
      return;
    }


    /**
     * Ctrl + Enter / Cmd + Enter
     * sends the message.
     */
    if (
      event.ctrlKey ||
      event.metaKey
    ) {

      event.preventDefault();


      if (
        !this.isSending() &&
        (
          this.newMessage.trim() ||
          this.attachedFile
        )
      ) {
        this.sendMessage();
      }

      return;
    }


    /**
     * Normal Enter:
     *
     * DO NOT prevent default.
     *
     * The textarea will create a new line.
     */
  }


  // ============================================================
  // ATTACHMENT
  // ============================================================

  /** Max file size before we attempt compression: 10 MB */
  private readonly MAX_FILE_BYTES = 10 * 1024 * 1024;

  onFileSelected(event: Event): void {

    const input = event.target as HTMLInputElement;
    const file  = input.files?.[0] ?? null;

    if (!file) return;

    if (file.size > this.MAX_FILE_BYTES) {
      // Images — compress in-browser via canvas
      if (file.type.startsWith('image/')) {
        this.compressImage(file).then(compressed => {
          this.attachedFile = compressed;
          const reader = new FileReader();
          reader.onload = e => { this.attachPreview = e.target?.result as string; };
          reader.readAsDataURL(compressed);
        });
      } else {
        // Non-image over 10 MB — reject
        alert(`File "${file.name}" exceeds the 10 MB limit and cannot be compressed. Please choose a smaller file.`);
        input.value = '';
      }
      return;
    }

    this.attachedFile = file;

    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = e => { this.attachPreview = e.target?.result as string; };
      reader.readAsDataURL(file);
    } else {
      this.attachPreview = null;
    }
  }

  /**
   * Compress an image file via canvas to a JPEG, targeting ≤ 9 MB.
   * Quality is stepped down until the output fits.
   */
  private compressImage(file: File): Promise<File> {
    return new Promise(resolve => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = ev => {
        const img = new Image();
        img.src = ev.target?.result as string;
        img.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width  = img.width;
          canvas.height = img.height;
          const ctx = canvas.getContext('2d')!;
          ctx.drawImage(img, 0, 0);

          let quality = 0.85;
          const tryCompress = () => {
            canvas.toBlob(blob => {
              if (!blob) { resolve(file); return; }
              if (blob.size <= this.MAX_FILE_BYTES || quality <= 0.1) {
                resolve(new File([blob], file.name, { type: 'image/jpeg' }));
              } else {
                quality -= 0.1;
                tryCompress();
              }
            }, 'image/jpeg', quality);
          };
          tryCompress();
        };
      };
    });
  }

  /**
   * Force-download an attachment via HttpClient (JWT token included automatically).
   * Fetches as a Blob, creates a temporary object URL, clicks a hidden <a>,
   * then revokes the URL — page never navigates away.
   */
  downloadAttachment(url: string, fileName: string): void {
    this.requestService.downloadAttachment(url).subscribe({
      next: (blob) => {
        const objectUrl = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = objectUrl;
        a.download = fileName || 'attachment';
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        // Release memory after a short delay
        setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      },
      error: (err) => {
        console.error('Failed to download attachment:', err);
      }
    });
  }


  // ============================================================
  // REMOVE ATTACHMENT
  // ============================================================

  removeAttachment(): void {

    this.attachedFile = null;

    this.attachPreview = null;
  }


  // ============================================================
  // SCROLL CHAT TO BOTTOM
  // ============================================================

  private scrollToBottom(
    behavior: ScrollBehavior = 'smooth'
  ): void {

    if (!isPlatformBrowser(this.platformId)) {
      return;
    }


    /**
     * Wait until Angular has rendered the messages.
     */
    setTimeout(() => {

      const container =
        this.messageContainer?.nativeElement;


      if (container) {

        container.scrollTo({
          top: container.scrollHeight,
          behavior,
        });

        return;
      }


      /**
       * Fallback if the container is not available.
       */
      try {

        this.msgEnd?.nativeElement?.scrollIntoView({
          behavior,
          block: 'end',
        });

      } catch {
        // Ignore scrolling errors.
      }

    }, 0);
  }


  // ============================================================
  // MESSAGE HELPERS
  // ============================================================

  isOwn(comment: RequestComment): boolean {

    return (
      comment.userName ===
      this.currentUserName
    );
  }


  // ============================================================
  // IMAGE CHECK
  // ============================================================

  isImage(
    url?: string | null
  ): boolean {

    if (!url) {
      return false;
    }

    return /\.(png|jpe?g|gif|webp|svg)$/i.test(url);
  }


  // ============================================================
  // AVATAR INITIAL
  // ============================================================

  avatarInitial(
    name: string
  ): string {

    return (
      name?.trim().charAt(0).toUpperCase() ||
      '?'
    );
  }


  // ============================================================
  // AVATAR COLOR
  // ============================================================

  avatarColor(
    name: string
  ): string {

    const colors = [
      'bg-purple-500',
      'bg-blue-500',
      'bg-emerald-500',
      'bg-rose-500',
      'bg-amber-500',
      'bg-cyan-500',
      'bg-fuchsia-500',
      'bg-teal-500',
    ];


    let hash = 0;


    for (
      let i = 0;
      i < name.length;
      i++
    ) {

      hash =
        name.charCodeAt(i) +
        ((hash << 5) - hash);
    }


    return colors[
      Math.abs(hash) % colors.length
    ];
  }


  // ============================================================
  // FORMAT MESSAGE TIME
  // ============================================================

  formatTime(
    iso: string
  ): string {

    return new Date(iso).toLocaleString(
      'en-US',
      {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      }
    );
  }


  // ============================================================
  // RESOLVE ATTACHMENT URL
  // ============================================================

  resolveUrl(
    url: string
  ): string {

    if (
      url.startsWith('http')
    ) {
      return url;
    }

    return this.apiUrl + url;
  }
}