package ar.edu.utn.frc.tup.piii.decks.controller;

import ar.edu.utn.frc.tup.piii.decks.dto.DeckCreateRequest;
import ar.edu.utn.frc.tup.piii.decks.dto.DeckDetailResponse;
import ar.edu.utn.frc.tup.piii.decks.dto.DeckResponse;
import ar.edu.utn.frc.tup.piii.decks.dto.DeckUpdateRequest;
import ar.edu.utn.frc.tup.piii.decks.dto.ValidationResponse;
import ar.edu.utn.frc.tup.piii.decks.service.DeckService;
import ar.edu.utn.frc.tup.piii.auth.entity.User;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/decks")
@RequiredArgsConstructor
public class DeckController {

    private final DeckService deckService;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("isAuthenticated()")
    public DeckResponse createDeck(@AuthenticationPrincipal UserDetails principal,
                                   @RequestBody DeckCreateRequest request) {
        return deckService.createDeck(extractUserId(principal), request);
    }

    @GetMapping
    @PreAuthorize("isAuthenticated()")
    public List<DeckResponse> getDecksByUser(@AuthenticationPrincipal UserDetails principal) {
        return deckService.getDecksByUser(extractUserId(principal));
    }

    @GetMapping("/starters")
    public List<DeckResponse> getStarters() {
        return deckService.getStarters();
    }

    @GetMapping("/{id}")
    @PreAuthorize("isAuthenticated()")
    public DeckDetailResponse getDeckById(@PathVariable Long id,
                                          @AuthenticationPrincipal UserDetails principal) {
        return deckService.getDeckById(id, extractUserId(principal));
    }

    @PutMapping("/{id}")
    @PreAuthorize("isAuthenticated()")
    public DeckDetailResponse updateDeck(@PathVariable Long id,
                                         @AuthenticationPrincipal UserDetails principal,
                                         @RequestBody DeckUpdateRequest request) {
        return deckService.updateDeck(id, extractUserId(principal), request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("isAuthenticated()")
    public void deleteDeck(@PathVariable Long id,
                           @AuthenticationPrincipal UserDetails principal) {
        deckService.deleteDeck(id, extractUserId(principal));
    }

    @PostMapping("/{id}/validate")
    @PreAuthorize("isAuthenticated()")
    public ValidationResponse validateDeck(@PathVariable Long id,
                                           @AuthenticationPrincipal UserDetails principal) {
        return deckService.validateDeck(id, extractUserId(principal));
    }

    @PutMapping("/{id}/favorite")
    @PreAuthorize("isAuthenticated()")
    public Boolean toggleFavorite(@PathVariable Long id,
                                  @AuthenticationPrincipal UserDetails principal) {
        return deckService.toggleFavorite(id, extractUserId(principal));
    }

    @PostMapping("/{id}/copy")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("isAuthenticated()")
    public DeckResponse copyStarter(@PathVariable Long id,
                                    @AuthenticationPrincipal UserDetails principal) {
        return deckService.copyStarter(id, extractUserId(principal));
    }

    private Long extractUserId(UserDetails principal) {
        if (principal instanceof User user) {
            return user.getId();
        }
        return Long.parseLong(principal.getUsername());
    }
}
