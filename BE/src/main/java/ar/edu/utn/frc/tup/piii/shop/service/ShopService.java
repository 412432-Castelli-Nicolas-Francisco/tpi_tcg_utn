package ar.edu.utn.frc.tup.piii.shop.service;

import ar.edu.utn.frc.tup.piii.shop.dto.BatchPackOpenResult;
import ar.edu.utn.frc.tup.piii.shop.dto.BoosterPackResponse;
import ar.edu.utn.frc.tup.piii.shop.dto.PackOpenResult;
import ar.edu.utn.frc.tup.piii.shop.dto.UserPaymentResponse;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.util.List;

public interface ShopService {

    List<BoosterPackResponse> getPacks();

    PackOpenResult openPack(Long packId, Long userId);

    BatchPackOpenResult openPacks(Long packId, Long userId, int quantity);

    /** Credits coins after a confirmed Mercado Pago payment. */
    long addMpCoins(Long userId, long amount, Long mpPaymentId);

    long getBalance(Long userId);

    Page<UserPaymentResponse> getPayments(Long userId, Pageable pageable);
}
