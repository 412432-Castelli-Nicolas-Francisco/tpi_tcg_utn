package ar.edu.utn.frc.tup.piii.cards.controller;

import ar.edu.utn.frc.tup.piii.cards.dto.CardResponse;
import ar.edu.utn.frc.tup.piii.cards.service.CardService;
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
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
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

    private static final int DEFAULT_PAGE_SIZE = 20;
    private static final int MAX_PAGE_SIZE = 500;

    private final CardService cardService;

    /**
     * Returns a paginated and optionally filtered list of cards.
     *
     * @param name      partial name search (case-insensitive)
     * @param supertype exact supertype filter, e.g. "Pokemon"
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
}
