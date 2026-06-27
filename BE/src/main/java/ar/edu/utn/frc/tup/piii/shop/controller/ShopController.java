package ar.edu.utn.frc.tup.piii.shop.controller;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.shop.dto.BatchPackOpenResult;
import ar.edu.utn.frc.tup.piii.shop.dto.BoosterPackResponse;
import ar.edu.utn.frc.tup.piii.shop.dto.OpenPackRequest;
import ar.edu.utn.frc.tup.piii.shop.dto.PackOpenResult;
import ar.edu.utn.frc.tup.piii.shop.service.ShopService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/shop")
@RequiredArgsConstructor
public class ShopController {

    private final ShopService shopService;

    @GetMapping("/packs")
    public List<BoosterPackResponse> getPacks() {
        return shopService.getPacks();
    }

    @PostMapping("/packs/{id}/open")
    @PreAuthorize("isAuthenticated()")
    public BatchPackOpenResult openPack(@PathVariable Long id,
                                        @Valid @RequestBody(required = false) OpenPackRequest request,
                                        @AuthenticationPrincipal UserDetails principal) {
        int quantity = (request != null) ? request.quantity() : 1;
        return shopService.openPacks(id, extractUserId(principal), quantity);
    }

    private Long extractUserId(UserDetails principal) {
        if (principal instanceof User user) {
            return user.getId();
        }
        return Long.parseLong(principal.getUsername());
    }
}
