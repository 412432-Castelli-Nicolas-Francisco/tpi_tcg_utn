package ar.edu.utn.frc.tup.piii.shared.exception;

public class NotYourTurnException extends RuntimeException {

    public NotYourTurnException() {
        super("It is not your turn");
    }

    public NotYourTurnException(String message) {
        super(message);
    }
}
