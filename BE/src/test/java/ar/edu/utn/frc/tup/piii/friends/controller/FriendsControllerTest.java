package ar.edu.utn.frc.tup.piii.friends.controller;

import ar.edu.utn.frc.tup.piii.friends.dto.FriendListItemResponse;
import ar.edu.utn.frc.tup.piii.friends.dto.FriendRequestsResponse;
import ar.edu.utn.frc.tup.piii.friends.dto.FriendshipCreatedResponse;
import ar.edu.utn.frc.tup.piii.friends.service.FriendsService;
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
import org.springframework.security.core.userdetails.User;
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
        controllers = FriendsController.class,
        excludeFilters = @ComponentScan.Filter(
                type = FilterType.ASSIGNABLE_TYPE,
                classes = JwtAuthenticationFilter.class
        )
)
@AutoConfigureMockMvc(addFilters = false)
class FriendsControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockBean
    private FriendsService friendsService;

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

    @Test
    void sendRequest_returnsCreated() throws Exception {
        FriendshipCreatedResponse response = new FriendshipCreatedResponse(1L, "PENDING");
        when(friendsService.sendRequest(eq(42L), any())).thenReturn(response);

        mockMvc.perform(post("/api/friends/request")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"rival\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.friendshipId").value(1))
                .andExpect(jsonPath("$.status").value("PENDING"));
    }

    @Test
    void getFriends_returnsList() throws Exception {
        when(friendsService.getFriends(42L)).thenReturn(List.of());

        mockMvc.perform(get("/api/friends"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isArray());
    }

    @Test
    void getPendingRequests_returnsResponse() throws Exception {
        FriendRequestsResponse response = new FriendRequestsResponse(List.of(), List.of());
        when(friendsService.getPendingRequests(42L)).thenReturn(response);

        mockMvc.perform(get("/api/friends/requests"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.received").isArray())
                .andExpect(jsonPath("$.sent").isArray());
    }

    @Test
    void acceptRequest_returnsMap() throws Exception {
        when(friendsService.acceptRequest(1L, 42L))
                .thenReturn(Map.of("status", "ACCEPTED"));

        mockMvc.perform(put("/api/friends/1/accept"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ACCEPTED"));
    }

    @Test
    void rejectRequest_returnsMap() throws Exception {
        when(friendsService.rejectRequest(2L, 42L))
                .thenReturn(Map.of("status", "REJECTED"));

        mockMvc.perform(put("/api/friends/2/reject"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("REJECTED"));
    }

    @Test
    void removeFriend_returnsNoContent() throws Exception {
        mockMvc.perform(delete("/api/friends/3"))
                .andExpect(status().isNoContent());

        verify(friendsService).removeFriend(3L, 42L);
    }
}
