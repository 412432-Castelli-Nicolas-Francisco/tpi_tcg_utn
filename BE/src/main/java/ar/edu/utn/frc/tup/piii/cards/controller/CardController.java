package ar.edu.utn.frc.tup.piii.cards.controller;

import ar.edu.utn.frc.tup.piii.cards.dto.CardResponse;
import ar.edu.utn.frc.tup.piii.cards.dto.CardSummaryResponse;
import ar.edu.utn.frc.tup.piii.cards.dto.CollectibleCardResponse;
import ar.edu.utn.frc.tup.piii.cards.service.CardService;
import ar.edu.utn.frc.tup.piii.cards.service.CollectibleCardService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.context.request.WebRequest;

import java.util.List;
import java.util.concurrent.TimeUnit;

import java.net.URI;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * REST controller exposing the card catalog endpoints.
 * Base path: /api/cards.
 */
@RestController
@RequestMapping("/api/cards")
@RequiredArgsConstructor
@Tag(name = "Cards", description = "Card catalog endpoints")
public class CardController {

    private static final int MAX_PAGE_SIZE = 500;

    private final CardService cardService;
    private final CollectibleCardService collectibleCardService;

    /**
     * Returns the catalog of non-playable collectible cards.
     *
     * <p>These cards exist only here: they are deliberately excluded from the
     * playable card catalog, the user collection, and deck building.
     *
     * @return list of collectible cards, ordered by name
     */
    @Operation(summary = "List non-playable collectible cards")
    @ApiResponses({
        @ApiResponse(responseCode = "200", description = "Success")
    })
    @GetMapping("/collectible")
    public ResponseEntity<List<CollectibleCardResponse>> getCollectibleCards() {
        return ResponseEntity.ok()
                .header(HttpHeaders.CACHE_CONTROL, "public, max-age=3600")
                .body(collectibleCardService.getCatalog());
    }

    /**
     * Returns a paginated and optionally filtered list of cards.
     *
     * @param name      partial name search (case-insensitive)
     * @param supertype exact supertype filter, e.g. "Pokémon"
     * @param rarity    exact rarity filter, e.g. "Rare Holo EX"
     * @param type      energy type filter, e.g. "Fire"
     * @param page      zero-based page index (default 0)
     * @param size      page size (default 20, max 500)
     * @return paginated card response
     */
    @Operation(summary = "List cards with optional filters and pagination")
    @ApiResponses({
        @ApiResponse(responseCode = "200", description = "Success")
    })
    @GetMapping
    public ResponseEntity<Page<CardResponse>> getCards(
            @Parameter(description = "Partial name search") @RequestParam(required = false) String name,
            @Parameter(description = "Exact supertype: Pokemon, Trainer, Energy")
            @RequestParam(required = false) String supertype,
            @Parameter(description = "Exact rarity") @RequestParam(required = false) String rarity,
            @Parameter(description = "Energy type in types[] array, e.g. Fire")
            @RequestParam(required = false) String type,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {

        int safeSize = Math.min(size, MAX_PAGE_SIZE);
        Pageable pageable = PageRequest.of(page, safeSize, Sort.by("name").ascending());
        Page<CardResponse> result = cardService.findAll(name, supertype, rarity, type, pageable);
        return ResponseEntity.ok()
                .header(HttpHeaders.CACHE_CONTROL, "public, max-age=31536000")
                .body(result);
    }

    /**
     * Lightweight catalog endpoint — same filters as {@link #getCards} but returns only the
     * fields needed for grid/list rendering. Use for Collection/Pokedex grids.
     */
    @Operation(summary = "List cards (summary projection) with optional filters and pagination")
    @ApiResponses({
        @ApiResponse(responseCode = "200", description = "Success")
    })
    @GetMapping("/summary")
    public ResponseEntity<Page<CardSummaryResponse>> getCardsSummary(
            @Parameter(description = "Partial name search") @RequestParam(required = false) String name,
            @Parameter(description = "Exact supertype") @RequestParam(required = false) String supertype,
            @Parameter(description = "Exact rarity") @RequestParam(required = false) String rarity,
            @Parameter(description = "Energy type in types[] array") @RequestParam(required = false) String type,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            WebRequest webRequest) {

        String etag = "\"" + cardService.catalogVersion() + "\"";
        if (webRequest.checkNotModified(etag)) {
            return ResponseEntity.status(HttpStatus.NOT_MODIFIED)
                    .eTag(etag)
                    .cacheControl(CacheControl.maxAge(1, TimeUnit.HOURS).cachePublic())
                    .build();
        }
        int safeSize = Math.min(size, MAX_PAGE_SIZE);
        Pageable pageable = PageRequest.of(page, safeSize, Sort.by("name").ascending());
        Page<CardSummaryResponse> result = cardService.findAllSummaries(name, supertype, rarity, type, pageable);
        return ResponseEntity.ok()
                .eTag(etag)
                .cacheControl(CacheControl.maxAge(1, TimeUnit.HOURS).cachePublic())
                .body(result);
    }

    /**
     * Returns a single card by its ID.
     *
     * @param id card ID, e.g. "xy1-1"
     * @return card response
     */
    @Operation(summary = "Get card by ID")
    @ApiResponses({
        @ApiResponse(responseCode = "200", description = "Success"),
        @ApiResponse(responseCode = "404", description = "Card not found")
    })
    @GetMapping("/{id}")
    public CardResponse getCard(@PathVariable String id) {
        return cardService.findById(id);
    }

    /**
     * Redirects to the small image URL for a card.
     * Fallback for clients that resolve images via a stable backend URL
     * (e.g. in-play snapshots that did not store the image URL directly).
     *
     * @param id card ID, e.g. "xy1-1"
     * @return 302 redirect to the external image URL, or 404 if card has no image
     */
    @Operation(summary = "Redirect to small image URL for a card")
    @ApiResponses({
        @ApiResponse(responseCode = "302", description = "Redirect to image URL"),
        @ApiResponse(responseCode = "404", description = "Card or image not found")
    })
    @GetMapping("/{id}/image/small")
    public ResponseEntity<Void> getCardImageSmall(@PathVariable String id) {
        return redirectToImage(cardService.findById(id).imageSmallUrl());
    }

    /**
     * Redirects to the large image URL for a card.
     *
     * @param id card ID, e.g. "xy1-1"
     * @return 302 redirect to the external image URL, or 404 if card has no image
     */
    @Operation(summary = "Redirect to large image URL for a card")
    @ApiResponses({
        @ApiResponse(responseCode = "302", description = "Redirect to image URL"),
        @ApiResponse(responseCode = "404", description = "Card or image not found")
    })
    @GetMapping("/{id}/image/large")
    public ResponseEntity<Void> getCardImageLarge(@PathVariable String id) {
        return redirectToImage(cardService.findById(id).imageLargeUrl());
    }

    private ResponseEntity<Void> redirectToImage(String url) {
        if (url == null || url.isBlank()) {
            return ResponseEntity.notFound().build();
        }
        return ResponseEntity.status(HttpStatus.FOUND)
                .location(URI.create(url))
                .header(HttpHeaders.CACHE_CONTROL, "public, max-age=31536000")
                .build();
    }
}
