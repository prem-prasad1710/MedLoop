package com.medloop.payments;

import com.medloop.payments.PaymentDtos.WebhookRequest;
import com.medloop.payments.PaymentDtos.WebhookResponse;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/payments")
public class PaymentController {

    private final PaymentService paymentService;

    public PaymentController(PaymentService paymentService) {
        this.paymentService = paymentService;
    }

    @PostMapping("/webhook")
    public WebhookResponse webhook(@Valid @RequestBody WebhookRequest request,
                                   @RequestHeader(value = "X-Payment-Signature", required = false) String signature) {
        return paymentService.handleWebhook(request, signature);
    }
}
