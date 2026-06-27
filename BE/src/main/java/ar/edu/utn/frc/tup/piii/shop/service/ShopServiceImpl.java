package ar.edu.utn.frc.tup.piii.shop.service;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.auth.repository.UserRepository;
import ar.edu.utn.frc.tup.piii.cards.dto.CardResponse;
import ar.edu.utn.frc.tup.piii.cards.dto.EnergyProfileDto;
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyProfileMapper;
import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.cards.entity.UserCollection;
import ar.edu.utn.frc.tup.piii.cards.repository.CardRepository;
import ar.edu.utn.frc.tup.piii.cards.repository.UserCollectionRepository;
import ar.edu.utn.frc.tup.piii.shop.dto.BatchPackOpenResult;
import ar.edu.utn.frc.tup.piii.shop.dto.BoosterPackResponse;
import ar.edu.utn.frc.tup.piii.shop.dto.PackOpenResult;
import ar.edu.utn.frc.tup.piii.shop.dto.UserPaymentResponse;
import ar.edu.utn.frc.tup.piii.shop.entity.BoosterPack;
import ar.edu.utn.frc.tup.piii.shop.entity.BoosterPackCard;
import ar.edu.utn.frc.tup.piii.shop.entity.CoinPackage;
import ar.edu.utn.frc.tup.piii.shop.entity.MpPayment;
import ar.edu.utn.frc.tup.piii.shop.entity.UserBoosterPack;
import ar.edu.utn.frc.tup.piii.shop.entity.WalletTransaction;
import ar.edu.utn.frc.tup.piii.shop.repository.BoosterPackCardRepository;
import ar.edu.utn.frc.tup.piii.shop.repository.BoosterPackRepository;
import ar.edu.utn.frc.tup.piii.shop.repository.CoinPackageRepository;
import ar.edu.utn.frc.tup.piii.shop.repository.MpPaymentRepository;
import ar.edu.utn.frc.tup.piii.shop.repository.UserBoosterPackRepository;
import ar.edu.utn.frc.tup.piii.shared.metrics.CodemonMetrics;
import ar.edu.utn.frc.tup.piii.shop.repository.WalletTransactionRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import com.fasterxml.jackson.databind.JsonNode;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class ShopServiceImpl implements ShopService {

    private static final String REASON_MP_PURCHASE = "MP_PURCHASE";

    private static final String REASON_PACK_PURCHASE = "PACK_PURCHASE";
    private static final List<String> PAYMENT_REASONS = List.of(REASON_MP_PURCHASE, REASON_PACK_PURCHASE);

    private final BoosterPackRepository boosterPackRepository;
    private final BoosterPackCardRepository boosterPackCardRepository;
    private final UserBoosterPackRepository userBoosterPackRepository;
    private final WalletTransactionRepository walletTransactionRepository;
    private final UserRepository userRepository;
    private final UserCollectionRepository userCollectionRepository;
    private final CardRepository cardRepository;
    private final MpPaymentRepository mpPaymentRepository;
    private final CoinPackageRepository coinPackageRepository;
    private final CodemonMetrics metrics;

    @Override
    public List<BoosterPackResponse> getPacks() {
        return boosterPackRepository.findAll().stream()
                .map(p -> new BoosterPackResponse(p.getId(), p.getName(), p.getDescription(), p.getPriceCoins(), p.getCardsPerPack(), p.getElementType()))
                .toList();
    }

    @Override
    @Transactional
    public PackOpenResult openPack(Long packId, Long userId) {
        BoosterPack pack = boosterPackRepository.findById(packId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Pack not found: " + packId));

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found: " + userId));

        if (user.getVirtualCurrencyBalance() < pack.getPriceCoins()) {
            throw new ResponseStatusException(HttpStatus.PAYMENT_REQUIRED, "Insufficient coins");
        }

        long newBalance = user.getVirtualCurrencyBalance() - pack.getPriceCoins();
        user.setVirtualCurrencyBalance(newBalance);
        userRepository.save(user);

        walletTransactionRepository.save(WalletTransaction.builder()
                .userId(userId)
                .delta(-pack.getPriceCoins())
                .reason("PACK_PURCHASE")
                .refTable("booster_packs")
                .refId(packId)
                .balanceAfter(newBalance)
                .description("Opened pack: " + pack.getName())
                .build());

        List<CardResponse> selectedCards = pack.getElementType() != null
                ? selectElementCards(pack)
                : selectCards(pack);

        upsertCollection(userId, selectedCards);

        userBoosterPackRepository.save(UserBoosterPack.builder()
                .userId(userId)
                .boosterPackId(packId)
                .obtainedAt(LocalDateTime.now())
                .openedAt(LocalDateTime.now())
                .obtainedFrom("PURCHASE")
                .build());

        metrics.recordBoosterBought();
        log.info("User {} opened pack {} — {} cards, new balance {}", userId, packId, selectedCards.size(), newBalance);
        return new PackOpenResult(selectedCards, newBalance);
    }

    @Override
    @Transactional
    public BatchPackOpenResult openPacks(Long packId, Long userId, int quantity) {
        BoosterPack pack = boosterPackRepository.findById(packId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Pack not found: " + packId));

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found: " + userId));

        long totalCost = (long) pack.getPriceCoins() * quantity;
        if (user.getVirtualCurrencyBalance() < totalCost) {
            throw new ResponseStatusException(HttpStatus.PAYMENT_REQUIRED, "Insufficient coins");
        }

        long newBalance = user.getVirtualCurrencyBalance() - totalCost;
        user.setVirtualCurrencyBalance(newBalance);
        userRepository.save(user);

        walletTransactionRepository.save(WalletTransaction.builder()
                .userId(userId)
                .delta(-totalCost)
                .reason(REASON_PACK_PURCHASE)
                .refTable("booster_packs")
                .refId(packId)
                .balanceAfter(newBalance)
                .description("Opened " + quantity + "x " + pack.getName())
                .build());

        LocalDateTime now = LocalDateTime.now();
        List<PackOpenResult> packs = new ArrayList<>();
        for (int i = 0; i < quantity; i++) {
            List<CardResponse> cards = pack.getElementType() != null
                    ? selectElementCards(pack)
                    : selectCards(pack);

            upsertCollection(userId, cards);

            userBoosterPackRepository.save(UserBoosterPack.builder()
                    .userId(userId)
                    .boosterPackId(packId)
                    .obtainedAt(now)
                    .openedAt(now)
                    .obtainedFrom("PURCHASE")
                    .build());

            metrics.recordBoosterBought();
            packs.add(new PackOpenResult(cards, newBalance));
        }

        log.info("User {} opened {}x pack {} — new balance {}", userId, quantity, packId, newBalance);
        return new BatchPackOpenResult(packs, newBalance);
    }

    @Override
    @Transactional
    public long addMpCoins(Long userId, long amount, Long mpPaymentId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found: " + userId));

        long newBalance = user.getVirtualCurrencyBalance() + amount;
        user.setVirtualCurrencyBalance(newBalance);
        userRepository.save(user);

        walletTransactionRepository.save(WalletTransaction.builder()
                .userId(userId)
                .delta(amount)
                .reason(REASON_MP_PURCHASE)
                .refTable("mp_payments")
                .refId(mpPaymentId)
                .balanceAfter(newBalance)
                .description("Mercado Pago purchase: +" + amount + " coins")
                .build());

        log.info("MP coins credited: user={} amount={} mpPaymentId={} newBalance={}",
                userId, amount, mpPaymentId, newBalance);
        return newBalance;
    }

    @Override
    @Transactional(readOnly = true)
    public Page<UserPaymentResponse> getPayments(Long userId, Pageable pageable) {
        Page<WalletTransaction> page = walletTransactionRepository
                .findByUserIdAndReasonIn(userId, PAYMENT_REASONS, pageable);

        List<Long> mpRefIds = page.getContent().stream()
                .filter(t -> REASON_MP_PURCHASE.equals(t.getReason()) && t.getRefId() != null)
                .map(WalletTransaction::getRefId)
                .toList();

        Map<Long, MpPayment> mpById = mpRefIds.isEmpty() ? Map.of() :
                mpPaymentRepository.findAllById(mpRefIds).stream()
                        .collect(Collectors.toMap(MpPayment::getId, p -> p));

        Map<String, String> pkgNames = coinPackageRepository.findAll().stream()
                .collect(Collectors.toMap(CoinPackage::getId, CoinPackage::getName, (a, b) -> a));

        return page.map(tx -> toUserPaymentResponse(tx, mpById, pkgNames));
    }

    private UserPaymentResponse toUserPaymentResponse(
            WalletTransaction tx,
            Map<Long, MpPayment> mpById,
            Map<String, String> pkgNames) {

        if (REASON_MP_PURCHASE.equals(tx.getReason()) && tx.getRefId() != null) {
            MpPayment mp = mpById.get(tx.getRefId());
            if (mp != null) {
                String name = pkgNames.getOrDefault(mp.getCoinPackageId(), mp.getCoinPackageId());
                return new UserPaymentResponse(
                        tx.getId(),
                        mp.getPriceArs().longValue(),
                        "ARS",
                        mp.getStatus(),
                        tx.getCreatedAt(),
                        mp.getMpPaymentId() != null ? mp.getMpPaymentId().toString() : null,
                        name + " (" + tx.getDelta() + " coins)");
            }
        }

        return new UserPaymentResponse(
                tx.getId(),
                Math.abs(tx.getDelta()),
                "COINS",
                "COMPLETED",
                tx.getCreatedAt(),
                null,
                tx.getDescription() != null ? tx.getDescription() : "Pack purchase");
    }

    @Override
    public long getBalance(Long userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found: " + userId))
                .getVirtualCurrencyBalance();
    }

    private List<CardResponse> selectElementCards(BoosterPack pack) {
        String elementType = pack.getElementType();
        List<Card> pool = cardRepository.findAll().stream()
                .filter(card -> {
                    List<String> types = card.getTypes();
                    boolean hasType = types != null && types.contains(elementType);
                    return switch (card.getSupertype()) {
                        case "Pokémon", "Pokemon", "Energy" -> hasType;
                        case "Trainer" -> true;
                        default -> false;
                    };
                })
                .collect(java.util.stream.Collectors.toCollection(ArrayList::new));

        if (pool.size() < pack.getCardsPerPack()) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR,
                    "Not enough cards for element: " + elementType);
        }

        Collections.shuffle(pool);
        return pool.stream()
                .limit(pack.getCardsPerPack())
                .map(this::toCardResponse)
                .toList();
    }

    private List<CardResponse> selectCards(BoosterPack pack) {
        JsonNode dist = pack.getRarityDistribution();
        List<CardResponse> result = new ArrayList<>();

        Iterator<Map.Entry<String, JsonNode>> fields = dist.fields();
        while (fields.hasNext()) {
            Map.Entry<String, JsonNode> entry = fields.next();
            String rarity = entry.getKey();
            int count = entry.getValue().asInt(0);
            if (count == 0) continue;

            List<BoosterPackCard> pool = boosterPackCardRepository.findByBoosterPackIdAndRarity(pack.getId(), rarity);
            if (pool.isEmpty()) continue;

            Collections.shuffle(pool);
            for (int i = 0; i < Math.min(count, pool.size()); i++) {
                cardRepository.findById(pool.get(i).getCardId())
                        .map(this::toCardResponse)
                        .ifPresent(result::add);
            }
        }

        if (result.isEmpty()) {
            List<BoosterPackCard> all = boosterPackCardRepository.findAll().stream()
                    .filter(bpc -> bpc.getBoosterPackId().equals(pack.getId()))
                    .toList();
            Collections.shuffle(new ArrayList<>(all));
            all.stream().limit(pack.getCardsPerPack())
                    .forEach(bpc -> cardRepository.findById(bpc.getCardId())
                            .map(this::toCardResponse)
                            .ifPresent(result::add));
        }

        return result;
    }

    private void upsertCollection(Long userId, List<CardResponse> cards) {
        List<UserCollection> existing = userCollectionRepository.findByUserId(userId);
        for (CardResponse card : cards) {
            existing.stream()
                    .filter(uc -> uc.getCardId().equals(card.id()))
                    .findFirst()
                    .ifPresentOrElse(
                            uc -> { uc.setQuantity(uc.getQuantity() + 1); userCollectionRepository.save(uc); },
                            () -> userCollectionRepository.save(UserCollection.builder()
                                    .userId(userId)
                                    .cardId(card.id())
                                    .quantity(1)
                                    .build())
                    );
        }
    }

    private CardResponse toCardResponse(Card card) {
        return new CardResponse(
                card.getId(),
                card.getName(),
                card.getNumber(),
                card.getSupertype(),
                card.getSubtypes(),
                card.getRarity(),
                card.getHp(),
                card.getTypes(),
                card.getEvolvesFrom(),
                card.getImageSmallUrl(),
                card.getImageLargeUrl(),
                card.getAttacks(),
                card.getWeaknesses(),
                card.getResistances(),
                card.getAbilities(),
                card.getRetreatCost(),
                card.getConvertedRetreatCost(),
                EnergyProfileDto.from(EnergyProfileMapper.forCard(card)),
                card.getRules(),
                card.getLegalities(),
                card.getArtist(),
                card.getFlavorText(),
                card.getNationalPokedexNumbers()
        );
    }
}
