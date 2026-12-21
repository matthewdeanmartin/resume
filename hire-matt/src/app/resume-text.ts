import { Component, computed, input } from '@angular/core';
import { splitKeywords } from './career';

@Component({
  selector: 'app-resume-text',
  template: `
    @if (redact()) {
      @for (part of parts(); track $index) {
        @if ($odd) {
          <span class="keyword">{{ part }}</span>
        } @else {
          <span class="ink">{{ part }}</span>
        }
      }
    } @else {
      {{ text() }}
    }
  `,
})
export class ResumeText {
  readonly text = input.required<string>();
  readonly redact = input.required<boolean>();
  readonly parts = computed(() => splitKeywords(this.text()));
}
