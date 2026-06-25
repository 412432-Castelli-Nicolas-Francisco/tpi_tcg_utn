package ar.edu.utn.frc.tup.piii.game.engine.service;

import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyKind;
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyProfile;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class EnergyRequirementValidatorTest {

    private EnergyRequirementValidator validator;
    private Map<String, EnergyProfile> profiles;

    private static final EnergyProfile FIRE_BASIC = new EnergyProfile(
        EnergyKind.BASIC, List.of("Fire"), 1, false, false, 0);
    private static final EnergyProfile WATER_BASIC = new EnergyProfile(
        EnergyKind.BASIC, List.of("Water"), 1, false, false, 0);
    private static final EnergyProfile GRASS_BASIC = new EnergyProfile(
        EnergyKind.BASIC, List.of("Grass"), 1, false, false, 0);
    private static final EnergyProfile DCE = new EnergyProfile(
        EnergyKind.SPECIAL, List.of("Colorless"), 2, true, false, 0);
    private static final EnergyProfile RAINBOW = new EnergyProfile(
        EnergyKind.SPECIAL, List.of(), 1, true, true, 10);

    @BeforeEach
    void setUp() {
        validator = new EnergyRequirementValidator();
        profiles = new HashMap<>();
        profiles.put("fire-energy", FIRE_BASIC);
        profiles.put("water-energy", WATER_BASIC);
        profiles.put("grass-energy", GRASS_BASIC);
        profiles.put("dce", DCE);
        profiles.put("rainbow", RAINBOW);
    }

    // -------------------------------------------------------------------------
    // canAfford — typed costs
    // -------------------------------------------------------------------------

    @Test
    void fire_energy_pays_fire_cost() {
        assertThat(validator.canAfford(
            List.of("Fire"),
            List.of("fire-energy"),
            profiles
        )).isTrue();
    }

    @Test
    void fire_energy_cannot_pay_water_cost() {
        assertThat(validator.canAfford(
            List.of("Water"),
            List.of("fire-energy"),
            profiles
        )).isFalse();
    }

    @Test
    void two_fire_energies_pay_fire_fire_cost() {
        assertThat(validator.canAfford(
            List.of("Fire", "Fire"),
            List.of("fire-energy", "fire-energy"),
            profiles
        )).isTrue();
    }

    @Test
    void fire_energy_pays_colorless_cost() {
        assertThat(validator.canAfford(
            List.of("Colorless"),
            List.of("fire-energy"),
            profiles
        )).isTrue();
    }

    // -------------------------------------------------------------------------
    // canAfford — DCE
    // -------------------------------------------------------------------------

    @Test
    void dce_pays_two_colorless_costs() {
        assertThat(validator.canAfford(
            List.of("Colorless", "Colorless"),
            List.of("dce"),
            profiles
        )).isTrue();
    }

    @Test
    void dce_cannot_pay_typed_fire_cost() {
        assertThat(validator.canAfford(
            List.of("Fire"),
            List.of("dce"),
            profiles
        )).isFalse();
    }

    @Test
    void dce_pays_colorless_plus_fire_when_combined_with_fire_energy() {
        assertThat(validator.canAfford(
            List.of("Fire", "Colorless", "Colorless"),
            List.of("fire-energy", "dce"),
            profiles
        )).isTrue();
    }

    // -------------------------------------------------------------------------
    // canAfford — Rainbow
    // -------------------------------------------------------------------------

    @Test
    void rainbow_pays_fire_cost() {
        assertThat(validator.canAfford(
            List.of("Fire"),
            List.of("rainbow"),
            profiles
        )).isTrue();
    }

    @Test
    void rainbow_pays_water_cost() {
        assertThat(validator.canAfford(
            List.of("Water"),
            List.of("rainbow"),
            profiles
        )).isTrue();
    }

    @Test
    void rainbow_and_fire_pay_fire_fire_cost() {
        assertThat(validator.canAfford(
            List.of("Fire", "Fire"),
            List.of("rainbow", "fire-energy"),
            profiles
        )).isTrue();
    }

    // -------------------------------------------------------------------------
    // canAfford — empty / null
    // -------------------------------------------------------------------------

    @Test
    void empty_cost_always_affordable() {
        assertThat(validator.canAfford(List.of(), List.of(), profiles)).isTrue();
        assertThat(validator.canAfford(null, List.of(), profiles)).isTrue();
    }

    @Test
    void unknown_card_defaults_to_one_colorless_unit() {
        assertThat(validator.canAfford(
            List.of("Colorless"),
            List.of("unknown-card"),
            profiles
        )).isTrue();
    }

    // -------------------------------------------------------------------------
    // providedUnits
    // -------------------------------------------------------------------------

    @Test
    void dce_provides_two_units() {
        assertThat(validator.providedUnits("dce", profiles)).isEqualTo(2);
    }

    @Test
    void basic_energy_provides_one_unit() {
        assertThat(validator.providedUnits("fire-energy", profiles)).isEqualTo(1);
    }

    @Test
    void unknown_card_provides_one_unit_fallback() {
        assertThat(validator.providedUnits("unknown", profiles)).isEqualTo(1);
    }

    // -------------------------------------------------------------------------
    // validateEnergyIndices
    // -------------------------------------------------------------------------

    @Test
    void dce_at_index_0_covers_retreat_cost_2() {
        List<String> attached = List.of("dce");
        assertThat(validator.validateEnergyIndices(List.of(0), 2, attached, profiles)).isTrue();
    }

    @Test
    void single_fire_cannot_cover_retreat_cost_2() {
        List<String> attached = List.of("fire-energy");
        assertThat(validator.validateEnergyIndices(List.of(0), 2, attached, profiles)).isFalse();
    }

    @Test
    void two_basic_energies_cover_retreat_cost_2() {
        List<String> attached = List.of("fire-energy", "water-energy");
        assertThat(validator.validateEnergyIndices(List.of(0, 1), 2, attached, profiles)).isTrue();
    }

    @Test
    void validate_empty_indices_allowed_when_retreat_cost_zero() {
        List<String> attached = List.of("fire-energy");
        assertThat(validator.validateEnergyIndices(List.of(), 0, attached, profiles)).isTrue();
    }

    @Test
    void validate_empty_indices_not_allowed_when_retreat_cost_nonzero() {
        List<String> attached = List.of("fire-energy");
        assertThat(validator.validateEnergyIndices(List.of(), 1, attached, profiles)).isFalse();
    }

    @Test
    void validate_null_indices_allowed_when_retreat_cost_zero() {
        List<String> attached = List.of("fire-energy");
        assertThat(validator.validateEnergyIndices(null, 0, attached, profiles)).isTrue();
    }

    @Test
    void validate_null_indices_not_allowed_when_retreat_cost_nonzero() {
        List<String> attached = List.of("fire-energy");
        assertThat(validator.validateEnergyIndices(null, 1, attached, profiles)).isFalse();
    }

    @Test
    void validate_negative_index_returns_false() {
        List<String> attached = List.of("fire-energy");
        assertThat(validator.validateEnergyIndices(List.of(-1), 1, attached, profiles)).isFalse();
    }

    @Test
    void validate_out_of_bounds_index_returns_false() {
        List<String> attached = List.of("fire-energy");
        assertThat(validator.validateEnergyIndices(List.of(5), 1, attached, profiles)).isFalse();
    }

    @Test
    void validate_duplicate_index_returns_false() {
        List<String> attached = List.of("fire-energy", "water-energy");
        assertThat(validator.validateEnergyIndices(List.of(0, 0), 2, attached, profiles)).isFalse();
    }

    @Test
    void provided_units_with_null_profile_lookup() {
        assertThat(validator.providedUnits("any-id", null)).isEqualTo(1);
    }

    @Test
    void unmet_cost_with_null_cost() {
        assertThat(validator.unmetCostCount(null, List.of("fire-energy"), profiles)).isEqualTo(0);
    }

    @Test
    void unmet_cost_with_colorless_deficit() {
        // Only fire energy but cost requires 2 colorless
        assertThat(validator.unmetCostCount(
            List.of("Colorless", "Colorless"), List.of("fire-energy"), profiles)).isEqualTo(1);
    }

    @Test
    void unmet_cost_with_specific_deficit() {
        // Water energy but cost requires Fire
        assertThat(validator.unmetCostCount(
            List.of("Fire"), List.of("water-energy"), profiles)).isEqualTo(1);
    }

    @Test
    void can_afford_with_null_attached_energies() {
        assertThat(validator.canAfford(List.of("Fire"), null, profiles)).isFalse();
    }
}
