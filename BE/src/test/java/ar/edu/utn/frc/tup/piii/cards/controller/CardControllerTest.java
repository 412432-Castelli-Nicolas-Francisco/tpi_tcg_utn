package ar.edu.utn.frc.tup.piii.cards.controller;

import ar.edu.utn.frc.tup.piii.cards.dto.CardResponse;
import ar.edu.utn.frc.tup.piii.cards.dto.CardSummaryResponse;
import ar.edu.utn.frc.tup.piii.cards.service.CardService;
import ar.edu.utn.frc.tup.piii.cards.service.CollectibleCardService;
import ar.edu.utn.frc.tup.piii.shared.ratelimit.RateLimitService;
import ar.edu.utn.frc.tup.piii.shared.security.JwtAuthenticationFilter;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.context.annotation.FilterType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(
        controllers = CardController.class,
        excludeFilters = @ComponentScan.Filter(
                type = FilterType.ASSIGNABLE_TYPE,
                classes = JwtAuthenticationFilter.class
        )
)
@AutoConfigureMockMvc(addFilters = false)
class CardControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private CardService cardService;

    @MockBean
    private RateLimitService rateLimitService;

    @MockBean
    private CollectibleCardService collectibleCardService;

    // --- GET /api/cards ---

    @Test
    void getCards_noFilters_returnsPage() throws Exception {
        // Given
        CardResponse card = buildCardResponse("xy1-1", "Venusaur");
        Page<CardResponse> page = new PageImpl<>(List.of(card));
        when(cardService.findAll(isNull(), isNull(), isNull(), isNull(), any(Pageable.class)))
                .thenReturn(page);

        // When / Then
        mockMvc.perform(get("/api/cards"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].id").value("xy1-1"))
                .andExpect(jsonPath("$.content[0].name").value("Venusaur"))
                .andExpect(header().string("Cache-Control", "public, max-age=31536000"));
    }

    @Test
    void getCards_withFilters_passesFiltersToService() throws Exception {
        // Given
        Page<CardResponse> page = new PageImpl<>(List.of());
        when(cardService.findAll(eq("char"), eq("Pokemon"), eq("Rare"), eq("Fire"), any(Pageable.class)))
                .thenReturn(page);

        // When / Then
        mockMvc.perform(get("/api/cards")
                        .param("name", "char")
                        .param("supertype", "Pokemon")
                        .param("rarity", "Rare")
                        .param("type", "Fire"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content").isArray());
    }

    @Test
    void getCards_pageSizeExceedsMax_isCapped() throws Exception {
        // Given
        Page<CardResponse> page = new PageImpl<>(List.of());
        when(cardService.findAll(isNull(), isNull(), isNull(), isNull(), any(Pageable.class)))
                .thenReturn(page);

        // When / Then
        mockMvc.perform(get("/api/cards")
                        .param("size", "1000"))
                .andExpect(status().isOk());
    }

    // --- GET /api/cards/summary ---

    @Test
    void getCardsSummary_returnsPageWithETag() throws Exception {
        // Given
        CardSummaryResponse summary = new CardSummaryResponse(
                "xy1-1", "Venusaur", "Pokemon", List.of("Grass"), List.of("Grass"),
                "Rare Holo EX", "180", "https://img/small.png", "https://img/large.png");
        Page<CardSummaryResponse> page = new PageImpl<>(List.of(summary));
        when(cardService.catalogVersion()).thenReturn("v1");
        when(cardService.findAllSummaries(isNull(), isNull(), isNull(), isNull(), any(Pageable.class)))
                .thenReturn(page);

        // When / Then
        mockMvc.perform(get("/api/cards/summary"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].id").value("xy1-1"))
                .andExpect(header().string("ETag", "\"v1\""));
    }

    @Test
    void getCardsSummary_matchingETag_returns304() throws Exception {
        // Given
        when(cardService.catalogVersion()).thenReturn("v1");

        // When / Then
        mockMvc.perform(get("/api/cards/summary")
                        .header("If-None-Match", "\"v1\""))
                .andExpect(status().isNotModified());
    }

    // --- GET /api/cards/{id} ---

    @Test
    void getCard_found_returnsCard() throws Exception {
        // Given
        CardResponse card = buildCardResponse("xy1-1", "Venusaur");
        when(cardService.findById("xy1-1")).thenReturn(card);

        // When / Then
        mockMvc.perform(get("/api/cards/xy1-1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value("xy1-1"))
                .andExpect(jsonPath("$.name").value("Venusaur"));
    }

    // --- GET /api/cards/{id}/image/small ---

    @Test
    void getCardImageSmall_withUrl_redirects() throws Exception {
        // Given
        CardResponse card = buildCardResponse("xy1-1", "Venusaur");
        when(cardService.findById("xy1-1")).thenReturn(card);

        // When / Then
        mockMvc.perform(get("/api/cards/xy1-1/image/small"))
                .andExpect(status().isFound())
                .andExpect(header().string("Location", "https://img/small.png"));
    }

    @Test
    void getCardImageSmall_noUrl_returns404() throws Exception {
        // Given
        CardResponse card = new CardResponse(
                "xy1-1", "Venusaur", "1", "Pokemon", List.of(), "Rare",
                "180", List.of("Grass"), null, null, "https://img/large.png",
                null, null, null, null, null, null, null, null, null, null, null, null);
        when(cardService.findById("xy1-1")).thenReturn(card);

        // When / Then
        mockMvc.perform(get("/api/cards/xy1-1/image/small"))
                .andExpect(status().isNotFound());
    }

    // --- GET /api/cards/{id}/image/large ---

    @Test
    void getCardImageLarge_withUrl_redirects() throws Exception {
        // Given
        CardResponse card = buildCardResponse("xy1-1", "Venusaur");
        when(cardService.findById("xy1-1")).thenReturn(card);

        // When / Then
        mockMvc.perform(get("/api/cards/xy1-1/image/large"))
                .andExpect(status().isFound())
                .andExpect(header().string("Location", "https://img/large.png"));
    }

    @Test
    void getCardImageLarge_noUrl_returns404() throws Exception {
        // Given
        CardResponse card = new CardResponse(
                "xy1-1", "Venusaur", "1", "Pokemon", List.of(), "Rare",
                "180", List.of("Grass"), null, "https://img/small.png", null,
                null, null, null, null, null, null, null, null, null, null, null, null);
        when(cardService.findById("xy1-1")).thenReturn(card);

        // When / Then
        mockMvc.perform(get("/api/cards/xy1-1/image/large"))
                .andExpect(status().isNotFound());
    }

    // --- helpers ---

    private CardResponse buildCardResponse(String id, String name) {
        return new CardResponse(
                id, name, "1", "Pokemon", List.of("Stage 2"), "Rare Holo EX",
                "180", List.of("Grass"), "Ivysaur", "https://img/small.png", "https://img/large.png",
                null, null, null, null, List.of("Grass", "Grass", "Colorless"), 3,
                null, null, null, null, null, null);
    }
}
