package ar.edu.utn.frc.tup.piii.decks.controller;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.decks.dto.DeckCreateRequest;
import ar.edu.utn.frc.tup.piii.decks.dto.DeckDetailResponse;
import ar.edu.utn.frc.tup.piii.decks.dto.DeckResponse;
import ar.edu.utn.frc.tup.piii.decks.dto.DeckUpdateRequest;
import ar.edu.utn.frc.tup.piii.decks.dto.ValidationResponse;
import ar.edu.utn.frc.tup.piii.decks.service.DeckService;
import ar.edu.utn.frc.tup.piii.shared.ratelimit.RateLimitService;
import ar.edu.utn.frc.tup.piii.shared.security.JwtAuthenticationFilter;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.context.annotation.FilterType;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;
import java.util.Map;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(
        controllers = DeckController.class,
        excludeFilters = @ComponentScan.Filter(
                type = FilterType.ASSIGNABLE_TYPE,
                classes = JwtAuthenticationFilter.class
        )
)
@AutoConfigureMockMvc(addFilters = false)
class DeckControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockBean
    private DeckService deckService;

    @MockBean
    private RateLimitService rateLimitService;

    private User mockUser;

    @BeforeEach
    void setupAuth() {
        mockUser = User.builder()
                .id(1L).username("ash").email("ash@test.com")
                .passwordHash("hashed").emailVerified(true)
                .build();
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(mockUser, null, mockUser.getAuthorities()));
    }

    @AfterEach
    void clearAuth() {
        SecurityContextHolder.clearContext();
    }

    // --- POST /api/decks ---

    @Test
    void createDeck_returns201() throws Exception {
        // Given
        DeckResponse response = new DeckResponse(1L, "Fire Deck", 20, false, false, true, List.of(), List.of());
        when(deckService.createDeck(eq(1L), any(DeckCreateRequest.class))).thenReturn(response);

        // When / Then
        mockMvc.perform(post("/api/decks")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Fire Deck",
                                "description", "A fire deck",
                                "cards", List.of(Map.of("cardId", "xy1-1", "quantity", 2))
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(1))
                .andExpect(jsonPath("$.name").value("Fire Deck"));
    }

    // --- GET /api/decks ---

    @Test
    void getDecksByUser_returnsListOfDecks() throws Exception {
        // Given
        DeckResponse deck = new DeckResponse(1L, "Fire Deck", 20, false, false, true, List.of(), List.of());
        when(deckService.getDecksByUser(1L)).thenReturn(List.of(deck));

        // When / Then
        mockMvc.perform(get("/api/decks"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(1))
                .andExpect(jsonPath("$[0].name").value("Fire Deck"));
    }

    // --- GET /api/decks/starters ---

    @Test
    void getStarters_returnsStarterDecks() throws Exception {
        // Given
        DeckResponse starter = new DeckResponse(10L, "Starter Fire", 60, false, true, true, List.of(), List.of());
        when(deckService.getStarters()).thenReturn(List.of(starter));

        // When / Then
        mockMvc.perform(get("/api/decks/starters"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(10))
                .andExpect(jsonPath("$[0].isStarter").value(true));
    }

    // --- GET /api/decks/{id} ---

    @Test
    void getDeckById_returnsDeckDetail() throws Exception {
        // Given
        DeckDetailResponse detail = new DeckDetailResponse(
                1L, "Fire Deck", "My fire deck", 20, false, false, true, List.of(), List.of());
        when(deckService.getDeckById(1L, 1L)).thenReturn(detail);

        // When / Then
        mockMvc.perform(get("/api/decks/1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(1))
                .andExpect(jsonPath("$.name").value("Fire Deck"))
                .andExpect(jsonPath("$.description").value("My fire deck"));
    }

    // --- PUT /api/decks/{id} ---

    @Test
    void updateDeck_returnsUpdatedDetail() throws Exception {
        // Given
        DeckDetailResponse detail = new DeckDetailResponse(
                1L, "Updated Deck", "Updated desc", 25, false, false, true, List.of(), List.of());
        when(deckService.updateDeck(eq(1L), eq(1L), any(DeckUpdateRequest.class))).thenReturn(detail);

        // When / Then
        mockMvc.perform(put("/api/decks/1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Updated Deck",
                                "description", "Updated desc",
                                "cards", List.of(Map.of("cardId", "xy1-2", "quantity", 3))
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Updated Deck"));
    }

    // --- DELETE /api/decks/{id} ---

    @Test
    void deleteDeck_returns204() throws Exception {
        // When / Then
        mockMvc.perform(delete("/api/decks/1"))
                .andExpect(status().isNoContent());

        verify(deckService).deleteDeck(1L, 1L);
    }

    // --- POST /api/decks/{id}/validate ---

    @Test
    void validateDeck_returnsValidationResult() throws Exception {
        // Given
        ValidationResponse validation = new ValidationResponse(true, List.of());
        when(deckService.validateDeck(1L, 1L)).thenReturn(validation);

        // When / Then
        mockMvc.perform(post("/api/decks/1/validate"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.valid").value(true))
                .andExpect(jsonPath("$.errors").isArray());
    }

    @Test
    void validateDeck_invalid_returnsErrors() throws Exception {
        // Given
        ValidationResponse validation = new ValidationResponse(false, List.of("Deck must have exactly 60 cards"));
        when(deckService.validateDeck(1L, 1L)).thenReturn(validation);

        // When / Then
        mockMvc.perform(post("/api/decks/1/validate"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.valid").value(false))
                .andExpect(jsonPath("$.errors[0]").value("Deck must have exactly 60 cards"));
    }

    // --- PUT /api/decks/{id}/favorite ---

    @Test
    void toggleFavorite_returnsNewState() throws Exception {
        // Given
        when(deckService.toggleFavorite(1L, 1L)).thenReturn(true);

        // When / Then
        mockMvc.perform(put("/api/decks/1/favorite"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").value(true));
    }

    // --- POST /api/decks/{id}/copy ---

    @Test
    void copyStarter_returns201() throws Exception {
        // Given
        DeckResponse copy = new DeckResponse(2L, "Starter Fire (Copy)", 60, false, false, true, List.of(), List.of());
        when(deckService.copyStarter(10L, 1L)).thenReturn(copy);

        // When / Then
        mockMvc.perform(post("/api/decks/10/copy"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(2))
                .andExpect(jsonPath("$.name").value("Starter Fire (Copy)"));
    }
}
