import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { ChatService } from '../../../../shared/services/chat.service';
import { FriendService } from '../../../../shared/services/friend.service';
import { DirectMessage, Friend } from '../../models/friends.models';

interface MessageNotification {
  friend: Friend;
  count: number;
  lastMessage: DirectMessage | undefined;
  friendshipId: number;
}

@Component({
  selector: 'app-message-notification',
  templateUrl: './message-notification.component.html',
  styleUrl: './message-notification.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MessageNotificationComponent {
  private readonly chatService = inject(ChatService);
  private readonly friendService = inject(FriendService);

  readonly notifications = computed((): MessageNotification[] => {
    const unread = this.chatService.unreadByFriendship();
    const conversations = this.chatService.conversations();
    const friends = this.friendService.friends();
    const activeId = this.chatService.activeFriendshipId();

    const result: MessageNotification[] = [];
    for (const [idStr, count] of Object.entries(unread)) {
      if (count <= 0) continue;
      const friendshipId = Number(idStr);
      if (friendshipId === activeId) continue;
      const friend = friends.find(f => f.id === friendshipId);
      if (!friend) continue;
      const messages = conversations[friendshipId] ?? [];
      result.push({ friend, count, lastMessage: messages[messages.length - 1], friendshipId });
    }
    return result;
  });

  openChat(friendshipId: number): void {
    this.chatService.openChat(friendshipId);
  }
}
