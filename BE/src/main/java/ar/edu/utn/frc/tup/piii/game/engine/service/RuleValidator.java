package ar.edu.utn.frc.tup.piii.game.engine.service;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.decks.dto.ValidationResponse;
import ar.edu.utn.frc.tup.piii.decks.entity.DeckCard;
import ar.edu.utn.frc.tup.piii.decks.service.DeckValidationService;
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyProfile;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;

/**
 * Validador de reglas del juego — punto de entrada unificado (patrón Facade) para
 * la validación de jugadas legales de Codemon TCG.
 *
 * <p>No reimplementa lógica: <b>delega</b> en los validadores especializados que ya
 * concentran y testean cada regla:
 * <ul>
 *   <li>{@link DeckValidationService} — reglas de construcción de mazo (60 cartas,
 *       Pokémon Básico, límite de copias, ACE SPEC, energías especiales).</li>
 *   <li>{@link EnergyRequirementValidator} — costo de energía de los ataques.</li>
 * </ul>
 *
 * <p>Existe para exponer las reglas bajo el nombre del dominio que usa la consigna
 * (RNF-02/04) y dar un único lugar desde donde validar reglas. La lógica delegada
 * está cubierta por {@code DeckValidationServiceTest}, {@code EnergyRequirementValidatorTest}
 * y {@code ValidateAttackHandlerTest}.
 */
@Service
public class RuleValidator {

    private final DeckValidationService deckValidationService;
    /** Sin estado de instancia: todos sus métodos reciben los datos por parámetro. */
    private final EnergyRequirementValidator energyRequirementValidator = new EnergyRequirementValidator();

    public RuleValidator(DeckValidationService deckValidationService) {
        this.deckValidationService = deckValidationService;
    }

    // ── Reglas de mazo ─────────────────────────────────────────────

    /**
     * Valida un mazo contra las reglas oficiales y devuelve el resultado con la
     * lista de errores (vacía si es legal).
     */
    public ValidationResponse validateDeck(List<DeckCard> deckCards, Map<String, Card> cardMap) {
        return deckValidationService.validate(deckCards, cardMap);
    }

    /** Atajo booleano: {@code true} si el mazo cumple todas las reglas. */
    public boolean isDeckLegal(List<DeckCard> deckCards, Map<String, Card> cardMap) {
        return validateDeck(deckCards, cardMap).valid();
    }

    // ── Reglas de ataque (energía) ─────────────────────────────────

    /**
     * Indica si las energías adjuntas alcanzan para pagar el costo del ataque.
     */
    public boolean canAffordAttack(List<String> attackCost,
                                   List<String> attachedEnergyCardIds,
                                   Map<String, EnergyProfile> profileLookup) {
        return energyRequirementValidator.canAfford(attackCost, attachedEnergyCardIds, profileLookup);
    }

    /**
     * Cantidad de unidades de costo que quedan sin pagar (0 = ataque pagable).
     */
    public int attackCostShortfall(List<String> attackCost,
                                   List<String> attachedEnergyCardIds,
                                   Map<String, EnergyProfile> profileLookup) {
        return energyRequirementValidator.unmetCostCount(attackCost, attachedEnergyCardIds, profileLookup);
    }
}
