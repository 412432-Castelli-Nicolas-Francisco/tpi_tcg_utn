package ar.edu.utn.frc.tup.piii.shop.service;

import ar.edu.utn.frc.tup.piii.shop.dto.BoosterPackResponse;
import ar.edu.utn.frc.tup.piii.shop.dto.PackOpenResult;

import java.util.List;

public interface ShopService {

    List<BoosterPackResponse> getPacks();

    PackOpenResult openPack(Long packId, Long userId);

    long addFreeCoins(Long userId, long amount);

    /** Credits coins after a confirmed Mercado Pago payment. */
    long addMpCoins(Long userId, long amount, Long mpPaymentId);

    long getBalance(Long userId);
}
