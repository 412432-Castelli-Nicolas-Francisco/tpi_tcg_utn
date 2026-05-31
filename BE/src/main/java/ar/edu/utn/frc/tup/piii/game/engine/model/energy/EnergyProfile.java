package ar.edu.utn.frc.tup.piii.game.engine.model.energy;

import java.util.List;

/**
 * Immutable descriptor of an energy card's attachment and payment behaviour.
 * Built once by EnergyProfileMapper when GameContext is constructed or restored.
 * No Spring annotations — pure POJO per POJO_REGISTRY.
 *
 * @param kind           BASIC or SPECIAL
 * @param provides       energy types this card provides (e.g. ["Fire"]); empty means providesAny
 * @param units          number of energy units contributed (DCE = 2, all others = 1)
 * @param attachToAny    true if the card can attach to any Pokemon regardless of type (DCE, Rainbow)
 * @param providesAny    true if the card acts as a wildcard type when paying attack costs (Rainbow)
 * @param onAttachDamage damage dealt to the target Pokemon when this energy is attached (Rainbow = 10)
 */
public record EnergyProfile(
    EnergyKind kind,
    List<String> provides,
    int units,
    boolean attachToAny,
    boolean providesAny,
    int onAttachDamage
) {}
