package ar.edu.utn.frc.tup.piii.game.engine.pipeline;

import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackResult;

public abstract class AttackHandler {

    private AttackHandler next;

    public AttackHandler setNext(AttackHandler next) {
        this.next = next;
        return next;
    }

    public abstract AttackResult handle(AttackRequest request);

    protected AttackResult proceed(AttackRequest request) {
        if (next == null) {
            return request.getResult();
        }
        return next.handle(request);
    }
}
