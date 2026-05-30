package ar.edu.utn.frc.tup.piii.shop.controller;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.shop.dto.AddCoinsRequest;
import ar.edu.utn.frc.tup.piii.shop.dto.UserPaymentResponse;
import ar.edu.utn.frc.tup.piii.shop.service.ShopService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/users/me")
@RequiredArgsConstructor
public class UserWalletController {

    private final ShopService shopService;

    @GetMapping("/balance")
    @PreAuthorize("isAuthenticated()")
    public Map<String, Long> getBalance(@AuthenticationPrincipal UserDetails principal) {
        long balance = shopService.getBalance(extractUserId(principal));
        return Map.of("balance", balance);
    }

    @PostMapping("/coins")
    @PreAuthorize("isAuthenticated()")
    public Map<String, Long> addFreeCoins(@AuthenticationPrincipal UserDetails principal,
                                          @RequestBody AddCoinsRequest request) {
        long newBalance = shopService.addFreeCoins(extractUserId(principal), request.amount());
        return Map.of("balance", newBalance);
    }

    @GetMapping("/payments")
    @PreAuthorize("isAuthenticated()")
    public Page<UserPaymentResponse> getPayments(
            @AuthenticationPrincipal UserDetails principal,
            @PageableDefault(size = 10, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable) {
        return shopService.getPayments(extractUserId(principal), pageable);
    }

    private Long extractUserId(UserDetails principal) {
        if (principal instanceof User user) {
            return user.getId();
        }
        return Long.parseLong(principal.getUsername());
    }
}
