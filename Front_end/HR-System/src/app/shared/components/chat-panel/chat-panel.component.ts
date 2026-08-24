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

  onFileSelected(event: Event): void {

    const input =
      event.target as HTMLInputElement;

    const file =
      input.files?.[0] ?? null;


    this.attachedFile = file;


    if (
      file &&
      file.type.startsWith('image/')
    ) {

      const reader =
        new FileReader();


      reader.onload = (e) => {

        this.attachPreview =
          e.target?.result as string;

      };


      reader.readAsDataURL(file);

    } else {

      this.attachPreview = null;
    }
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