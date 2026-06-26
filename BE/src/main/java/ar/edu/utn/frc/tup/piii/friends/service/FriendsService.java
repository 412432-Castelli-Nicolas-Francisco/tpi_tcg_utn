package ar.edu.utn.frc.tup.piii.friends.service;

import ar.edu.utn.frc.tup.piii.friends.dto.FriendListItemResponse;
import ar.edu.utn.frc.tup.piii.friends.dto.FriendRequestBody;
import ar.edu.utn.frc.tup.piii.friends.dto.FriendRequestsResponse;
import ar.edu.utn.frc.tup.piii.friends.dto.FriendshipCreatedResponse;

import java.util.List;
import java.util.Map;

public interface FriendsService {

    FriendshipCreatedResponse sendRequest(Long requesterId, FriendRequestBody body);

    List<FriendListItemResponse> getFriends(Long userId);

    FriendRequestsResponse getPendingRequests(Long userId);

    Map<String, String> acceptRequest(Long friendshipId, Long userId);

    Map<String, String> rejectRequest(Long friendshipId, Long userId);

    void removeFriend(Long friendshipId, Long userId);

    void broadcastPresenceToFriends(Long userId, String presenceStatus);

    /**
     * Presence label to broadcast when {@code userId} enters a game, including
     * the match type when resolvable: {@code PLAYING_PVE} / {@code PLAYING_QUEUE}
     * / {@code PLAYING_ROOM}, or a plain {@code PLAYING} fallback.
     */
    String resolvePlayingStatus(Long userId);
}
