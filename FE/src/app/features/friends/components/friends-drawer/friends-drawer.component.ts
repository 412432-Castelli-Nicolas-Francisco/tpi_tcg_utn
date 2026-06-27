import { ChangeDetectionStrategy, Component, HostListener, computed, inject, signal } from '@angular/core';
import { NgTemplateOutlet, UpperCasePipe } from '@angular/common';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { NgIconComponent } from '@ng-icons/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';

import { ChatService } from '../../../../shared/services/chat.service';
import { FriendService } from '../../../../shared/services/friend.service';
import { AudioService } from '../../../../shared/services/audio.service';
import { DirectMessage, Friend } from '../../models/friends.models';

interface FriendFolder {
  id: string;
  name: string;
  memberIds: number[];
}

const STATUS_ORDER: Record<string, number> = { online: 0, 'in-game': 1, playing: 1, away: 2, offline: 3 };

function sortByStatus(friends: Friend[]): Friend[] {
  return [...friends].sort((a, b) => (STATUS_ORDER[a.status] ?? 3) - (STATUS_ORDER[b.status] ?? 3));
}

@Component({
  selector: 'app-friends-drawer',
  imports: [NgIconComponent, TranslatePipe, UpperCasePipe, NgTemplateOutlet, ReactiveFormsModule],
  templateUrl: './friends-drawer.component.html',
  styleUrl: './friends-drawer.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FriendsDrawerComponent {
  private readonly friendService = inject(FriendService);
  private readonly chatService = inject(ChatService);
  private readonly translate = inject(TranslateService);
  private readonly audioService = inject(AudioService);

  private readonly FOLDERS_KEY = 'codemon_friend_folders';

  readonly searchQuery = this.friendService.searchQuery;
  readonly requests = computed(() => this.friendService.requests());
  readonly friends = computed(() => this.friendService.friends());
  readonly unreadByFriendship = computed(() => this.chatService.unreadByFriendship());
  readonly activeFriendshipId = computed(() => this.chatService.activeFriendshipId());
  readonly newWhileMinimizedCount = computed(() => this.chatService.newWhileMinimizedCount());
  readonly visibleInvitations = computed(() => this.friendService.invitations().slice(0, 3));

  private readonly filtered = computed(() => {
    const q = this.searchQuery().toLowerCase().trim();
    return q ? this.friends().filter(f => f.username.toLowerCase().includes(q)) : this.friends();
  });

  readonly hasAnyFriends = computed(() => this.friends().length > 0);
  readonly hasAnyRequests = computed(() => this.requests().length > 0);

  readonly unreadConversations = computed(() => {
    const unread = this.chatService.unreadByFriendship();
    const conversations = this.chatService.conversations();
    const friends = this.friends();
    return Object.entries(unread)
      .filter(([, count]) => count > 0)
      .map(([friendshipIdStr, count]) => {
        const friendshipId = Number(friendshipIdStr);
        const friend = friends.find(f => f.id === friendshipId);
        if (!friend) return null;
        const messages = conversations[friendshipId] ?? [];
        return { friend, count, lastMessage: messages[messages.length - 1] };
      })
      .filter((entry): entry is { friend: Friend; count: number; lastMessage: DirectMessage } => entry !== null);
  });

  // Folders
  readonly folders = signal<FriendFolder[]>(this.loadFolders());
  readonly collapsedFolderIds = signal<Set<string>>(new Set());
  readonly amigosCollapsed = signal(false);
  readonly offlineCollapsed = signal(true);
  readonly creatingFolder = signal(false);
  readonly newFolderControl = new FormControl('', [Validators.required, Validators.minLength(1)]);

  // Unassigned = friends not in any folder, excluding offline (they go to DESCONECTADO)
  readonly unassignedFriends = computed(() => {
    const assignedIds = new Set(this.folders().flatMap(f => f.memberIds));
    return sortByStatus(
      this.filtered().filter(f => !assignedIds.has(f.id) && f.status !== 'offline')
    );
  });

  // All offline friends regardless of folder (for DESCONECTADO section)
  readonly allOfflineFriends = computed(() =>
    this.filtered().filter(f => f.status === 'offline')
  );

  // Drag & drop — 'amigos' sentinel for the AMIGOS drop zone
  readonly draggingFriendId = signal<number | null>(null);
  readonly dragOverTarget = signal<string | null>(null);

  // UI state
  readonly dismissingIds = signal<Set<number>>(new Set());
  readonly addFriendOpen = signal(false);
  readonly addFriendControl = new FormControl('', [Validators.required, Validators.minLength(3)]);
  readonly addFriendStatus = signal<'idle' | 'loading' | 'success' | 'error'>('idle');
  readonly addFriendError = signal('');

  // ── Folder methods ───────────────────────────────────────────────────────────

  private loadFolders(): FriendFolder[] {
    try {
      const raw = localStorage.getItem(this.FOLDERS_KEY);
      return raw ? (JSON.parse(raw) as FriendFolder[]) : [];
    } catch { return []; }
  }

  private saveFolders(folders: FriendFolder[]): void {
    localStorage.setItem(this.FOLDERS_KEY, JSON.stringify(folders));
  }

  playClick(): void {
    this.audioService.playSfx('/audio/button-click.m4a');
  }

  startCreateFolder(): void {
    this.playClick();
    this.creatingFolder.set(true);
    this.newFolderControl.reset();
  }

  cancelCreateFolder(): void {
    this.audioService.playSfx('/audio/cancel_btn_sfx.mp3');
    this.creatingFolder.set(false);
    this.newFolderControl.reset();
  }

  confirmCreateFolder(): void {
    const name = this.newFolderControl.value?.trim();
    if (!name) return;
    this.playClick();
    const folder: FriendFolder = { id: `f-${Date.now()}`, name, memberIds: [] };
    this.folders.update(fs => {
      const updated = [...fs, folder];
      this.saveFolders(updated);
      return updated;
    });
    this.creatingFolder.set(false);
    this.newFolderControl.reset();
  }

  deleteFolder(id: string): void {
    this.playClick();
    this.folders.update(fs => {
      const updated = fs.filter(f => f.id !== id);
      this.saveFolders(updated);
      return updated;
    });
  }

  toggleFolderCollapsed(id: string): void {
    this.playClick();
    this.collapsedFolderIds.update(s => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id); else n.add(id);
      return n;
    });
  }

  isFolderCollapsed(id: string): boolean {
    return this.collapsedFolderIds().has(id);
  }

  friendsInFolder(folder: FriendFolder): Friend[] {
    return sortByStatus(this.filtered().filter(f => folder.memberIds.includes(f.id)));
  }

  onlineFriendsInFolder(folder: FriendFolder): number {
    return this.filtered().filter(f => folder.memberIds.includes(f.id) && f.status !== 'offline').length;
  }

  moveFriendToFolder(friendId: number, folderId: string | null): void {
    this.folders.update(fs => {
      const updated = fs.map(f => ({ ...f, memberIds: f.memberIds.filter(id => id !== friendId) }));
      if (folderId) {
        const target = updated.find(f => f.id === folderId);
        if (target) target.memberIds.push(friendId);
      }
      this.saveFolders(updated);
      return updated;
    });
  }

  // ── Drag & drop ──────────────────────────────────────────────────────────────

  onDragStart(event: DragEvent, friendId: number): void {
    this.draggingFriendId.set(friendId);
    event.dataTransfer?.setData('text/plain', String(friendId));
  }

  onDragEnd(): void {
    this.draggingFriendId.set(null);
    this.dragOverTarget.set(null);
  }

  onDragOver(event: DragEvent, target: string): void {
    event.preventDefault();
    this.dragOverTarget.set(target);
  }

  onDragLeave(event: DragEvent, target: string): void {
    const rel = event.relatedTarget as Node | null;
    const curr = event.currentTarget as HTMLElement;
    if (!rel || !curr.contains(rel)) {
      if (this.dragOverTarget() === target) this.dragOverTarget.set(null);
    }
  }

  onDrop(event: DragEvent, folderId: string | null): void {
    event.preventDefault();
    const friendId = Number(event.dataTransfer?.getData('text/plain'));
    if (friendId) this.moveFriendToFolder(friendId, folderId);
    this.draggingFriendId.set(null);
    this.dragOverTarget.set(null);
  }

  isDragging(id: number): boolean { return this.draggingFriendId() === id; }
  isDropTarget(target: string): boolean { return this.dragOverTarget() === target && this.draggingFriendId() !== null; }

  rowClass(status: string): string { return `friend-row friend-row--${status}`; }
  avatarClass(status: string): string { return `friend-avatar friend-avatar--${status}`; }
  barClass(status: string): string { return `status-bar status-bar--${status}`; }

  // ── Existing methods ─────────────────────────────────────────────────────────

  @HostListener('document:keydown.escape')
  close(): void {
    if (this.chatService.activeFriendshipId()) return;
    this.playClick();
    this.friendService.closeDrawer();
  }

  toggleAddFriend(): void {
    this.playClick();
    this.addFriendOpen.update(v => !v);
    if (!this.addFriendOpen()) {
      this.addFriendControl.reset();
      this.addFriendStatus.set('idle');
    }
  }

  sendRequest(): void {
    const username = this.addFriendControl.value?.trim();
    if (!username || this.addFriendControl.invalid) return;
    this.playClick();
    this.addFriendStatus.set('loading');
    this.friendService.sendRequest(username).subscribe({
      next: () => {
        this.addFriendStatus.set('success');
        this.addFriendControl.reset();
        setTimeout(() => this.addFriendStatus.set('idle'), 2000);
      },
      error: (err) => {
        this.addFriendStatus.set('error');
        this.addFriendError.set(err?.error?.message ?? 'Error sending request');
      },
    });
  }

  onSearchInput(event: Event): void {
    this.friendService.searchQuery.set((event.target as HTMLInputElement).value);
  }

  acceptRequest(friendshipId: number): void {
    this.playClick();
    this.animateDismiss(friendshipId, () => this.friendService.acceptRequest(friendshipId));
  }

  declineRequest(friendshipId: number): void {
    this.playClick();
    this.animateDismiss(friendshipId, () => this.friendService.declineRequest(friendshipId));
  }

  acceptInvitation(id: number): void {
    this.playClick();
    this.animateDismiss(id, () => this.friendService.acceptInvitation(id));
  }

  declineInvitation(id: number): void {
    this.playClick();
    this.animateDismiss(id, () => this.friendService.declineInvitation(id));
  }

  isDismissing(id: number): boolean { return this.dismissingIds().has(id); }

  onContextMenu(event: MouseEvent, friend: Friend): void {
    event.preventDefault();
    event.stopPropagation();
    this.friendService.openContextMenu(friend, event.clientX, event.clientY);
  }

  openChat(friendshipId: number): void {
    this.playClick();
    this.chatService.openChat(friendshipId);
  }

  private animateDismiss(id: number, action: () => void): void {
    this.dismissingIds.update(s => new Set([...s, id]));
    setTimeout(() => {
      action();
      this.dismissingIds.update(s => { const n = new Set(s); n.delete(id); return n; });
    }, 280);
  }

  get statusLabel(): Record<string, string> {
    return {
      online: this.translate.instant('FRIENDS.STATUS.ONLINE'),
      'in-game': this.translate.instant('FRIENDS.STATUS.IN_GAME'),
      playing: this.translate.instant('FRIENDS.STATUS.PLAYING'),
      away: this.translate.instant('FRIENDS.STATUS.AWAY'),
      offline: this.translate.instant('FRIENDS.STATUS.OFFLINE'),
    };
  }

  /** Status label, with the match mode for in-game friends: "En partida · Ranked". */
  statusText(friend: Friend): string {
    const base = this.statusLabel[friend.status] ?? '';
    if (friend.status === 'in-game' && friend.gameMode) {
      const mode = this.translate.instant(`FRIENDS.GAME_MODE.${friend.gameMode.toUpperCase()}`);
      return mode ? `${base} · ${mode}` : base;
    }
    return base;
  }
}
