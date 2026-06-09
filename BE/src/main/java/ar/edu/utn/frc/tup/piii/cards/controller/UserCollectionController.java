package ar.edu.utn.frc.tup.piii.cards.controller;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.cards.dto.CollectionItemResponse;
import ar.edu.utn.frc.tup.piii.cards.dto.CollectionStatsResponse;
import ar.edu.utn.frc.tup.piii.cards.dto.CollectionViewResponse;
import ar.edu.utn.frc.tup.piii.cards.service.UserCollectionService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/users/me")
@RequiredArgsConstructor
public class UserCollectionController {

    private static final int DEFAULT_PAGE_SIZE = 20;
    private static final int MAX_PAGE_SIZE = 500;

    private final UserCollectionService userCollectionService;

    @GetMapping("/collection")
    @PreAuthorize("isAuthenticated()")
    public List<CollectionItemResponse> getMyCollection(
            @AuthenticationPrincipal UserDetails principal) {
        return userCollectionService.getMyCollection(extractUserId(principal));
    }

    @GetMapping("/collection/paged")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<Page<CollectionItemResponse>> getMyCollectionPaged(
            @AuthenticationPrincipal UserDetails principal,
            @RequestParam(defaultValue = "all") String filter,
            @RequestParam(required = false) String type,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        Long userId = extractUserId(principal);
        int safeSize = Math.min(size, MAX_PAGE_SIZE);
        Pageable pageable = PageRequest.of(page, safeSize, Sort.by("name").ascending());
        Page<CollectionItemResponse> result = userCollectionService.getMyCollectionPage(userId, filter, pageable);
        return ResponseEntity.ok()
                .header(HttpHeaders.CACHE_CONTROL, "public, max-age=31536000")
                .body(result);
    }

    @GetMapping("/collection/stats")
    @PreAuthorize("isAuthenticated()")
    public CollectionStatsResponse getCollectionStats(
            @AuthenticationPrincipal UserDetails principal) {
        return userCollectionService.getCollectionStats(extractUserId(principal));
    }

    @GetMapping("/collection/view")
    @PreAuthorize("isAuthenticated()")
    public CollectionViewResponse getCollectionView(
            @AuthenticationPrincipal UserDetails principal) {
        return userCollectionService.getCollectionView(extractUserId(principal));
    }

    private Long extractUserId(UserDetails principal) {
        if (principal instanceof User user) {
            return user.getId();
        }
        return Long.parseLong(principal.getUsername());
    }
}
