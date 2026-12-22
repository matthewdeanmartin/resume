import { Component, computed, ElementRef, input, signal, viewChild } from '@angular/core';
import { LucideCopy, LucideShare2, LucideX } from '@lucide/angular';
import { defaultRole } from './career';

@Component({
  selector: 'app-share',
  imports: [LucideCopy, LucideShare2, LucideX],
  template: `
    <dialog #modal aria-labelledby="share-title">
      <button class="icon close" (click)="modal.close()" aria-label="Close">
        <svg lucideX></svg>
      </button>
      <h2 id="share-title">Share my résumé</h2>
      <label
        >Link to my original résumé<input #link readonly [value]="url()" (focus)="link.select()"
      /></label>
      <div class="form-actions">
        <button (click)="copy(link)"><svg lucideCopy></svg>Copy link</button>
        @if (native()) {
          <button class="primary" (click)="share()"><svg lucideShare2></svg>Share…</button>
        }
      </div>
      <p role="status">{{ status() }}</p>
      <div class="share-links">
        <a
          [href]="
            'mailto:?subject=Matthew%20Martin%20%E2%80%94%20R%C3%A9sum%C3%A9&body=' + encoded()
          "
          >Email</a
        >
        <a [href]="'https://www.linkedin.com/sharing/share-offsite/?url=' + encoded()">LinkedIn</a>
        <a [href]="'https://bsky.app/intent/compose?text=' + encoded()">Bluesky</a>
        <a [href]="'https://mastodon.social/share?text=' + encoded()">Mastodon</a>
      </div>
    </dialog>
  `,
})
export class Share {
  readonly modal = viewChild.required<ElementRef<HTMLDialogElement>>('modal');
  readonly native = signal(false);
  readonly status = signal('');
  readonly role = input(defaultRole);
  readonly url = computed(
    () =>
      'https://matthewdeanmartin.github.io/resume/' +
      (this.role() === defaultRole ? '' : '?role=' + this.role()),
  );
  readonly encoded = computed(() => encodeURIComponent(this.url()));
  open() {
    this.native.set(typeof navigator.share === 'function');
    this.status.set('');
    this.modal().nativeElement.showModal();
  }
  async copy(input: HTMLInputElement) {
    try {
      await navigator.clipboard.writeText(this.url());
      this.status.set('Link copied.');
    } catch {
      input.select();
      this.status.set('Please copy the selected link.');
    }
  }
  async share() {
    try {
      await navigator.share({ url: this.url(), title: 'Matthew Martin — Résumé' });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError'))
        this.status.set('Please use Copy link.');
    }
  }
}
