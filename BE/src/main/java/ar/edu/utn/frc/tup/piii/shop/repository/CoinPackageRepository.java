package ar.edu.utn.frc.tup.piii.shop.repository;

import ar.edu.utn.frc.tup.piii.shop.entity.CoinPackage;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CoinPackageRepository extends JpaRepository<CoinPackage, String> {

    List<CoinPackage> findAllByActiveTrue();
}
