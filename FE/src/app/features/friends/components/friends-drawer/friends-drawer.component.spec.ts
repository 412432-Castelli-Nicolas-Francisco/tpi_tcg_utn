import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { FriendsDrawerComponent } from './friends-drawer.component';
import { FriendService } from '../../../../shared/services/friend.service';
import { ChatService } from '../../../../shared/services/chat.service';
import { provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { signal, computed } from '@angular/core';
import { of, throwError } from 'rxjs';

function makeFriend(overrides: any = {}) {
  return { id: 1, username: 'ash', status: 'online', avatarUrl: null, ...overrides };
}

describe('FriendsDrawerComponent', () => {
  let fixture: ComponentFixture<FriendsDrawerComponent>;
  let component: FriendsDrawerComponent;
  let friendSpy: jasmine.SpyObj<FriendService>;
  let chatSpy: jasmine.SpyObj<ChatService>;

  // Señales mutables compartidas entre beforeEach y tests
  let friendsSignal: ReturnType<typeof signal<any[]>>;
  let activeFriendshipIdSignal: ReturnType<typeof signal<number | null>>;
  let unreadByFriendshipSignal: ReturnType<typeof signal<Record<string, number>>>;
  let conversationsSignal: ReturnType<typeof signal<Record<number, any[]>>>;

  beforeEach(async () => {
    friendsSignal = signal<any[]>([
      makeFriend({ id: 1, status: 'online' }),
      makeFriend({ id: 2, status: 'offline', username: 'brock' }),
    ]);
    const pendingSignal = signal<any[]>([]);
    activeFriendshipIdSignal = signal<number | null>(null);
    unreadByFriendshipSignal = signal<Record<string, number>>({});
    conversationsSignal = signal<Record<number, any[]>>({});

    friendSpy = jasmine.createSpyObj('FriendService', [
      'closeDrawer', 'acceptInvitation', 'declineInvitation', 'removeFriend', 'sendRequest',
      'openContextMenu', 'closeContextMenu', 'acceptRequest', 'declineRequest',
    ], {
      friends: friendsSignal,
      requests: pendingSignal,
      invitations: computed(() => []),
      searchQuery: signal(''),
    });

    chatSpy = jasmine.createSpyObj('ChatService', ['openChat'], {
      unreadByFriendship: unreadByFriendshipSignal,
      conversations: conversationsSignal,
      activeFriendshipId: activeFriendshipIdSignal,
    });

    await TestBed.configureTestingModule({
      imports: [FriendsDrawerComponent],
      providers: [
        provideRouter([]),
        provideTranslateService(),
        { provide: FriendService, useValue: friendSpy },
        { provide: ChatService, useValue: chatSpy },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(FriendsDrawerComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should be created', () => { expect(component).toBeTruthy(); });

  it('hasAnyFriends() returns true when friends exist', () => {
    expect(component.hasAnyFriends()).toBe(true);
  });

  it('unassignedFriends() returns non-offline friends not in folders', () => {
    expect(component.unassignedFriends().length).toBe(1);
    expect(component.unassignedFriends()[0].status).toBe('online');
  });

  it('allOfflineFriends() returns only offline friends', () => {
    expect(component.allOfflineFriends().length).toBe(1);
  });

  it('close() calls friendService.closeDrawer()', () => {
    component.close();
    expect(friendSpy.closeDrawer).toHaveBeenCalled();
  });

  it('toggleAddFriend() flips addFriendOpen', () => {
    expect(component.addFriendOpen()).toBe(false);
    component.toggleAddFriend();
    expect(component.addFriendOpen()).toBe(true);
  });

  it('offlineCollapsed starts true and can be toggled', () => {
    expect(component.offlineCollapsed()).toBe(true);
    component.offlineCollapsed.update(v => !v);
    expect(component.offlineCollapsed()).toBe(false);
  });

  it('onContextMenu() sets contextMenuFriendId and coordinates', () => {
    const friend = makeFriend();
    const event = new MouseEvent('contextmenu', { clientX: 100, clientY: 200, bubbles: true });
    Object.defineProperty(event, 'preventDefault', { value: jasmine.createSpy() });
    Object.defineProperty(event, 'stopPropagation', { value: jasmine.createSpy() });
    component.onContextMenu(event, friend as any);
    expect(friendSpy.openContextMenu).toHaveBeenCalledWith(friend as any, 100, 200);
  });

  it('onContextMenu() prevents the default browser menu', () => {
    const friend = makeFriend();
    const event = new MouseEvent('contextmenu', { clientX: 100, clientY: 200 });
    const preventDefault = jasmine.createSpy();
    Object.defineProperty(event, 'preventDefault', { value: preventDefault });
    Object.defineProperty(event, 'stopPropagation', { value: jasmine.createSpy() });
    component.onContextMenu(event, friend as any);
    expect(preventDefault).toHaveBeenCalled();
  });

  it('openChat() calls chatService.openChat()', () => {
    component.openChat(42);
    expect(chatSpy.openChat).toHaveBeenCalledWith(42);
  });

  it('statusText() returns the plain status label when not in-game', () => {
    const friend = { ...makeFriend(), status: 'online' };
    expect(component.statusText(friend as any)).toBe(component.statusLabel['online']);
  });

  it('statusText() appends the game mode for in-game friends', () => {
    const friend = { ...makeFriend(), status: 'in-game', gameMode: 'ranked' };
    const text = component.statusText(friend as any);
    expect(text).toContain(component.statusLabel['in-game']);
    expect(text).toContain('·');
  });

  it('isDismissing() returns false initially', () => {
    expect(component.isDismissing(99)).toBe(false);
  });

  // ── ramas adicionales ──────────────────────────────────────────────────────

  it('declineInvitation() marks the id as dismissing and calls the service after the animation', () => {
    jasmine.clock().install();
    component.declineInvitation(5);
    expect(component.isDismissing(5)).toBeTrue();
    expect(friendSpy.declineInvitation).not.toHaveBeenCalled();
    jasmine.clock().tick(300);
    expect(friendSpy.declineInvitation).toHaveBeenCalledWith(5);
    expect(component.isDismissing(5)).toBeFalse();
    jasmine.clock().uninstall();
  });

  it('acceptInvitation() calls the service after the animation', () => {
    jasmine.clock().install();
    component.acceptInvitation(7);
    expect(component.isDismissing(7)).toBeTrue();
    jasmine.clock().tick(300);
    expect(friendSpy.acceptInvitation).toHaveBeenCalledWith(7);
    jasmine.clock().uninstall();
  });

  // ── Folder: crear, cancelar, confirmar, eliminar ──────────────────────────

  it('startCreateFolder() activa el modo de creación', () => {
    expect(component.creatingFolder()).toBeFalse();
    component.startCreateFolder();
    expect(component.creatingFolder()).toBeTrue();
  });

  it('cancelCreateFolder() desactiva el modo de creación', () => {
    component.creatingFolder.set(true);
    component.cancelCreateFolder();
    expect(component.creatingFolder()).toBeFalse();
  });

  it('confirmCreateFolder() no hace nada con nombre vacío', () => {
    component.newFolderControl.setValue('');
    const before = component.folders().length;
    component.confirmCreateFolder();
    expect(component.folders().length).toBe(before);
    expect(component.creatingFolder()).toBeFalse();
  });

  it('confirmCreateFolder() agrega la carpeta con nombre válido', () => {
    component.newFolderControl.setValue('Mi Carpeta');
    const before = component.folders().length;
    component.confirmCreateFolder();
    expect(component.folders().length).toBe(before + 1);
    expect(component.folders()[before].name).toBe('Mi Carpeta');
    expect(component.creatingFolder()).toBeFalse();
  });

  it('deleteFolder() elimina la carpeta por id', () => {
    component.newFolderControl.setValue('Temp');
    component.confirmCreateFolder();
    const id = component.folders()[component.folders().length - 1].id;
    const before = component.folders().length;
    component.deleteFolder(id);
    expect(component.folders().length).toBe(before - 1);
  });

  it('toggleFolderCollapsed() añade y quita el id del set', () => {
    component.toggleFolderCollapsed('f-1');
    expect(component.isFolderCollapsed('f-1')).toBeTrue();
    component.toggleFolderCollapsed('f-1');
    expect(component.isFolderCollapsed('f-1')).toBeFalse();
  });

  // ── friendsInFolder / onlineFriendsInFolder ───────────────────────────────

  it('friendsInFolder() retorna los amigos asignados a la carpeta', () => {
    component.newFolderControl.setValue('Test');
    component.confirmCreateFolder();
    const folderId = component.folders()[component.folders().length - 1].id;
    component.moveFriendToFolder(1, folderId);
    // Obtener la referencia actualizada DESPUÉS del move
    const updatedFolder = component.folders().find(f => f.id === folderId)!;
    const result = component.friendsInFolder(updatedFolder);
    expect(result.some(f => f.id === 1)).toBeTrue();
  });

  it('onlineFriendsInFolder() cuenta solo los no-offline', () => {
    component.newFolderControl.setValue('Mix');
    component.confirmCreateFolder();
    const folderId = component.folders()[component.folders().length - 1].id;
    component.moveFriendToFolder(1, folderId); // online
    component.moveFriendToFolder(2, folderId); // offline
    const updatedFolder = component.folders().find(f => f.id === folderId)!;
    expect(component.onlineFriendsInFolder(updatedFolder)).toBe(1);
  });

  // ── moveFriendToFolder ────────────────────────────────────────────────────

  it('moveFriendToFolder() con folderId null quita el amigo de todas las carpetas', () => {
    component.newFolderControl.setValue('F1');
    component.confirmCreateFolder();
    const folder = component.folders()[component.folders().length - 1];
    component.moveFriendToFolder(1, folder.id);
    expect(folder.memberIds).not.toContain(1);
    component.moveFriendToFolder(1, null);
    expect(component.folders().every(f => !f.memberIds.includes(1))).toBeTrue();
  });

  // ── Drag & drop ───────────────────────────────────────────────────────────

  it('onDragStart() establece el id del amigo arrastrado', () => {
    const dt = { setData: jasmine.createSpy() };
    const event = { dataTransfer: dt } as any;
    component.onDragStart(event, 5);
    expect(component.draggingFriendId()).toBe(5);
    expect(dt.setData).toHaveBeenCalledWith('text/plain', '5');
  });

  it('onDragEnd() resetea el estado de drag', () => {
    component.draggingFriendId.set(5);
    component.dragOverTarget.set('folder-1');
    component.onDragEnd();
    expect(component.draggingFriendId()).toBeNull();
    expect(component.dragOverTarget()).toBeNull();
  });

  it('onDragOver() establece el target y llama preventDefault', () => {
    const event = { preventDefault: jasmine.createSpy() } as any;
    component.onDragOver(event, 'folder-x');
    expect(event.preventDefault).toHaveBeenCalled();
    expect(component.dragOverTarget()).toBe('folder-x');
  });

  it('onDrop() mueve el amigo si hay dataTransfer válido', () => {
    component.newFolderControl.setValue('DrpFolder');
    component.confirmCreateFolder();
    const folder = component.folders()[component.folders().length - 1];
    const event = {
      preventDefault: jasmine.createSpy(),
      dataTransfer: { getData: () => '1' },
    } as any;
    component.onDrop(event, folder.id);
    expect(component.draggingFriendId()).toBeNull();
    expect(component.dragOverTarget()).toBeNull();
  });

  it('onDrop() no mueve si friendId es 0', () => {
    const event = {
      preventDefault: jasmine.createSpy(),
      dataTransfer: { getData: () => '' },
    } as any;
    const before = JSON.stringify(component.folders());
    component.onDrop(event, 'any');
    expect(JSON.stringify(component.folders())).toBe(before);
  });

  it('isDragging() es true cuando el id coincide', () => {
    component.draggingFriendId.set(3);
    expect(component.isDragging(3)).toBeTrue();
    expect(component.isDragging(4)).toBeFalse();
  });

  it('isDropTarget() es true cuando target y dragging están activos', () => {
    component.draggingFriendId.set(1);
    component.dragOverTarget.set('folder-1');
    expect(component.isDropTarget('folder-1')).toBeTrue();
    expect(component.isDropTarget('folder-2')).toBeFalse();
  });

  it('onDragLeave() limpia dragOverTarget si el relatedTarget está fuera', () => {
    component.dragOverTarget.set('folder-1');
    const outerDiv = document.createElement('div');
    const event = {
      relatedTarget: null,
      currentTarget: outerDiv,
    } as any;
    component.onDragLeave(event, 'folder-1');
    expect(component.dragOverTarget()).toBeNull();
  });

  it('onDragLeave() no limpia si relatedTarget está dentro del currentTarget', () => {
    component.dragOverTarget.set('folder-1');
    const parent = document.createElement('div');
    const child = document.createElement('span');
    parent.appendChild(child);
    const event = {
      relatedTarget: child,
      currentTarget: parent,
    } as any;
    component.onDragLeave(event, 'folder-1');
    expect(component.dragOverTarget()).toBe('folder-1');
  });

  // ── CSS helpers ───────────────────────────────────────────────────────────

  it('rowClass(), avatarClass(), barClass() incluyen el status', () => {
    expect(component.rowClass('online')).toContain('online');
    expect(component.avatarClass('away')).toContain('away');
    expect(component.barClass('offline')).toContain('offline');
  });

  // ── sendRequest ───────────────────────────────────────────────────────────

  it('sendRequest() no hace nada si el control es inválido', () => {
    component.addFriendControl.setValue('');
    component.sendRequest();
    expect(friendSpy.sendRequest).not.toHaveBeenCalled();
  });

  it('sendRequest() pone estado success en happy path', fakeAsync(() => {
    friendSpy.sendRequest.and.returnValue(of({ friendshipId: 1, status: 'pending' } as any));
    component.addFriendControl.setValue('pikachu');
    component.sendRequest();
    expect(component.addFriendStatus()).toBe('success');
    tick(2100);
    expect(component.addFriendStatus()).toBe('idle');
  }));

  it('sendRequest() pone estado error con mensaje del backend', () => {
    friendSpy.sendRequest.and.returnValue(throwError(() => ({ error: { message: 'Ya son amigos' } })));
    component.addFriendControl.setValue('pikachu');
    component.sendRequest();
    expect(component.addFriendStatus()).toBe('error');
    expect(component.addFriendError()).toBe('Ya son amigos');
  });

  it('sendRequest() usa mensaje de fallback si no hay error.message', () => {
    friendSpy.sendRequest.and.returnValue(throwError(() => ({})));
    component.addFriendControl.setValue('pikachu');
    component.sendRequest();
    expect(component.addFriendError()).toBe('Error sending request');
  });

  // ── toggleAddFriend - rama cierre ──────────────────────────────────────────

  it('toggleAddFriend() al cerrar resetea el control', () => {
    component.addFriendOpen.set(true);
    component.addFriendControl.setValue('pikachu');
    component.addFriendStatus.set('error');
    component.toggleAddFriend();
    expect(component.addFriendOpen()).toBeFalse();
    expect(component.addFriendControl.value).toBeNull();
    expect(component.addFriendStatus()).toBe('idle');
  });

  // ── close() con chat activo ───────────────────────────────────────────────

  it('close() llama closeDrawer incluso si hay un chat activo o minimizado', () => {
    activeFriendshipIdSignal.set(42);
    component.close();
    expect(friendSpy.closeDrawer).toHaveBeenCalled();
  });

  // ── acceptRequest / declineRequest ────────────────────────────────────────

  it('acceptRequest() llama friendService.acceptRequest después de la animación', () => {
    jasmine.clock().install();
    component.acceptRequest(10);
    expect(component.isDismissing(10)).toBeTrue();
    jasmine.clock().tick(300);
    expect(friendSpy.acceptRequest).toHaveBeenCalledWith(10);
    jasmine.clock().uninstall();
  });

  it('declineRequest() llama friendService.declineRequest después de la animación', () => {
    jasmine.clock().install();
    component.declineRequest(11);
    jasmine.clock().tick(300);
    expect(friendSpy.declineRequest).toHaveBeenCalledWith(11);
    jasmine.clock().uninstall();
  });

  // ── onSearchInput ─────────────────────────────────────────────────────────

  it('onSearchInput() actualiza searchQuery en el servicio', () => {
    const event = { target: { value: 'brock' } } as any;
    component.onSearchInput(event);
    expect(friendSpy.searchQuery()).toBe('brock');
  });

  // ── statusText con in-game sin gameMode ────────────────────────────────────

  it('statusText() retorna solo el label base cuando in-game sin gameMode', () => {
    const friend = makeFriend({ status: 'in-game', gameMode: null });
    const text = component.statusText(friend as any);
    expect(text).toBe(component.statusLabel['in-game']);
  });

  // ── hasAnyRequests ────────────────────────────────────────────────────────

  it('hasAnyRequests() es false cuando no hay solicitudes', () => {
    expect(component.hasAnyRequests()).toBeFalse();
  });

  // ── unreadConversations ───────────────────────────────────────────────────

  it('unreadConversations() filtra mensajes no leídos con amigo conocido', () => {
    unreadByFriendshipSignal.set({ 1: 3 });
    conversationsSignal.set({ 1: [{ text: 'hola' }] });
    const result = component.unreadConversations();
    expect(result.length).toBe(1);
    expect(result[0].count).toBe(3);
  });

  it('unreadConversations() excluye entradas sin amigo correspondiente', () => {
    unreadByFriendshipSignal.set({ 999: 1 });
    conversationsSignal.set({});
    const result = component.unreadConversations();
    expect(result.length).toBe(0);
  });
});
