package ar.edu.utn.frc.tup.piii.cards.service;

import ar.edu.utn.frc.tup.piii.cards.dto.CollectionItemResponse;

import java.util.List;

public interface UserCollectionService {

    /**
     * Returns all cards owned by the given user with their quantities.
     *
     * @param userId the authenticated user's ID
     * @return list of collection items, empty if the user has no cards yet
     */
    List<CollectionItemResponse> getMyCollection(Long userId);
}
