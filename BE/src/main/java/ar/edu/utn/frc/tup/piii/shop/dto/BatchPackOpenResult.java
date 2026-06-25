package ar.edu.utn.frc.tup.piii.shop.dto;

import java.util.List;

public record BatchPackOpenResult(
        List<PackOpenResult> packs,
        long newBalance
) {
}
