package ar.edu.utn.frc.tup.piii.lobby.controller;

import ar.edu.utn.frc.tup.piii.lobby.dto.RoomResponse;
import ar.edu.utn.frc.tup.piii.lobby.service.RoomService;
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
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.User;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDateTime;
import java.util.List;

import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(
        controllers = RoomController.class,
        excludeFilters = @ComponentScan.Filter(
                type = FilterType.ASSIGNABLE_TYPE,
                classes = JwtAuthenticationFilter.class
        )
)
@AutoConfigureMockMvc(addFilters = false)
class RoomControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private RoomService roomService;

    @MockBean
    private RateLimitService rateLimitService;

    private static final RoomResponse SAMPLE_ROOM = new RoomResponse(
            1L, "ABCDE", "WAITING",
            LocalDateTime.of(2025, 6, 1, 12, 0), null, List.of());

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

    @Test
    void create_returnsCreatedRoom() throws Exception {
        when(roomService.createRoom(42L, 10L)).thenReturn(SAMPLE_ROOM);

        mockMvc.perform(post("/api/rooms")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"deckId\":10}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.roomId").value(1))
                .andExpect(jsonPath("$.code").value("ABCDE"))
                .andExpect(jsonPath("$.status").value("WAITING"));
    }

    @Test
    void join_returnsRoom() throws Exception {
        when(roomService.joinRoom(42L, 5L, "ABCDE")).thenReturn(SAMPLE_ROOM);

        mockMvc.perform(post("/api/rooms/ABCDE/join")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"deckId\":5}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value("ABCDE"));
    }

    @Test
    void get_returnsRoom() throws Exception {
        when(roomService.getRoomByCode(42L, "ABCDE")).thenReturn(SAMPLE_ROOM);

        mockMvc.perform(get("/api/rooms/ABCDE"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value("ABCDE"));
    }

    @Test
    void ready_returnsRoom() throws Exception {
        RoomResponse readyRoom = new RoomResponse(
                1L, "ABCDE", "READY",
                LocalDateTime.of(2025, 6, 1, 12, 0), null, List.of());
        when(roomService.markReady(42L, "ABCDE")).thenReturn(readyRoom);

        mockMvc.perform(post("/api/rooms/ABCDE/ready"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("READY"));
    }

    @Test
    void cancel_returnsNoContent() throws Exception {
        mockMvc.perform(delete("/api/rooms/1"))
                .andExpect(status().isNoContent());

        verify(roomService).cancelRoom(1L, 42L);
    }
}
