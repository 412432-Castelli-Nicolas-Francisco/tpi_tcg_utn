package ar.edu.utn.frc.tup.piii.cards.controller;

import ar.edu.utn.frc.tup.piii.cards.dto.CardResponse;
import ar.edu.utn.frc.tup.piii.cards.dto.CardSummaryResponse;
import ar.edu.utn.frc.tup.piii.cards.dto.CollectionItemResponse;
import ar.edu.utn.frc.tup.piii.cards.dto.CollectionStatsResponse;
import ar.edu.utn.frc.tup.piii.cards.dto.CollectionViewResponse;
import ar.edu.utn.frc.tup.piii.cards.service.UserCollectionService;
import ar.edu.utn.frc.tup.piii.shared.ratelimit.RateLimitService;
import ar.edu.utn.frc.tup.piii.shared.security.JwtAuthenticationFilter;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.context.annotation.FilterType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.User;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;

@WebMvcTest(
        controllers = UserCollectionController.class,
        excludeFilters = @ComponentScan.Filter(
                type = FilterType.ASSIGNABLE_TYPE,
                classes = JwtAuthenticationFilter.class
        )
)
@AutoConfigureMockMvc(addFilters = false)
class UserCollectionControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private UserCollectionService userCollectionService;

    @MockBean
    private RateLimitService rateLimitService;

    @BeforeEach
    void setupAuth() {
        var userDetails = User.withUsername("42").password("").roles("USER").build();
        var auth = new UsernamePasswordAuthenticationToken(userDetails, null, userDetails.getAuthorities());
        SecurityContextHolder.getContext().setAuthentication(auth);
    }

    @AfterEach
    void clearAuth() {
        SecurityContextHolder.clearContext();
    }

    private CollectionItemResponse sampleItem() {
        CardResponse card = new CardResponse(
                "xy1-42", "Pikachu", "42", "Pokemon",
                List.of("Basic"), "Common", "60", List.of("Lightning"),
                null, "https://img.example.com/pikachu.png",
                "https://img.example.com/pikachu-hires.png",
                null, null, null, null, null, null, null, null, null, null, null, null);
        return new CollectionItemResponse(card, 1, "2025-06-01T10:00:00");
    }

    @Test
    void getMyCollection_returnsCollectionItems() throws Exception {
        when(userCollectionService.getMyCollection(42L)).thenReturn(List.of(sampleItem()));

        mockMvc.perform(get("/api/users/me/collection"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].card.id").value("xy1-42"))
                .andExpect(jsonPath("$[0].card.name").value("Pikachu"));
    }

    @Test
    void getMyCollection_returnsEmptyList() throws Exception {
        when(userCollectionService.getMyCollection(42L)).thenReturn(List.of());

        mockMvc.perform(get("/api/users/me/collection"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isArray())
                .andExpect(jsonPath("$").isEmpty());
    }

    @Test
    void getMyCollectionPaged_returnsPagedResults() throws Exception {
        Page<CollectionItemResponse> page = new PageImpl<>(List.of(sampleItem()));
        when(userCollectionService.getMyCollectionPage(eq(42L), eq("all"), any()))
                .thenReturn(page);

        mockMvc.perform(get("/api/users/me/collection/paged")
                        .param("filter", "all")
                        .param("page", "0")
                        .param("size", "20"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].card.id").value("xy1-42"))
                .andExpect(header().string("Cache-Control", "public, max-age=31536000"));
    }

    @Test
    void getMyCollectionPaged_clampsSizeToMax() throws Exception {
        Page<CollectionItemResponse> page = new PageImpl<>(List.of());
        when(userCollectionService.getMyCollectionPage(eq(42L), eq("all"), any()))
                .thenReturn(page);

        mockMvc.perform(get("/api/users/me/collection/paged")
                        .param("size", "9999"))
                .andExpect(status().isOk());

        verify(userCollectionService).getMyCollectionPage(eq(42L), eq("all"), any());
    }

    @Test
    void getCollectionStats_returnsStats() throws Exception {
        CollectionStatsResponse stats = new CollectionStatsResponse(
                150, 200, 75.0, 300, List.of(), List.of(), List.of());
        when(userCollectionService.getCollectionStats(42L)).thenReturn(stats);

        mockMvc.perform(get("/api/users/me/collection/stats"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalUniqueCards").value(150))
                .andExpect(jsonPath("$.totalCardsInSet").value(200));
    }

    @Test
    void getCollectionView_returnsView() throws Exception {
        CollectionStatsResponse stats = new CollectionStatsResponse(
                150, 200, 75.0, 300, List.of(), List.of(), List.of());
        CollectionViewResponse view = new CollectionViewResponse(List.of(), List.of(), stats);
        when(userCollectionService.getCollectionView(42L)).thenReturn(view);

        mockMvc.perform(get("/api/users/me/collection/view"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.stats.totalUniqueCards").value(150));
    }
}
