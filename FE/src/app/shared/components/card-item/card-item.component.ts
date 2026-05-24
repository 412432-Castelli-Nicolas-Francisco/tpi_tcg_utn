import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { NgOptimizedImage } from '@angular/common';
import { Card } from '../../models/card.models';

@Component({
  selector: 'app-card-item',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgOptimizedImage],
  template: `
    <div
      class="card-item rounded-lg border border-gray-200 bg-white overflow-hidden shadow-sm hover:shadow-md transition-shadow cursor-pointer select-none"
      [class.draggable]="draggable()"
      [attr.draggable]="draggable() ? 'true' : null"
      (dragstart)="onDragStart($event)"
      (click)="onClick()"
    >
      <img
        class="w-full h-auto object-cover"
        [ngSrc]="card().imageSmallUrl"
        [alt]="card().name"
        width="245"
        height="342"
      />
      <div class="p-2">
        <h4 class="text-sm font-semibold text-gray-900 truncate">{{ card().name }}</h4>
        <span class="text-xs text-gray-500">{{ card().supertype }}</span>
      </div>
    </div>
  `,
  styles: `
    .draggable {
      cursor: grab;
    }
    .draggable:active {
      cursor: grabbing;
    }
  `
})
export class CardItemComponent {
  card = input.required<Card>();
  draggable = input(false);
  cardClick = output<Card>();

  onDragStart(event: DragEvent) {
    event.dataTransfer!.effectAllowed = 'copy';
    event.dataTransfer!.setData('cardId', this.card().id);
  }

  onClick() {
    this.cardClick.emit(this.card());
  }
}
