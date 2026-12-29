package com.medloop.orders;

import com.medloop.common.PageResponse;
import com.medloop.orders.OrderDtos.CreateOrderRequest;
import com.medloop.orders.OrderDtos.OrderDto;
import com.medloop.orders.OrderDtos.PayRequest;
import com.medloop.orders.OrderDtos.UpdateStatusRequest;
import com.medloop.security.SecurityUtils;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/orders")
public class OrderController {

    private final OrderService orderService;

    public OrderController(OrderService orderService) {
        this.orderService = orderService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public OrderDto create(@Valid @RequestBody CreateOrderRequest request) {
        return orderService.create(SecurityUtils.currentUserId(), request);
    }

    @GetMapping
    public PageResponse<OrderDto> list(@RequestParam(required = false) OrderStatus status,
                                       @RequestParam(defaultValue = "0") int page,
                                       @RequestParam(defaultValue = "20") int size) {
        return orderService.list(SecurityUtils.currentUserId(), status, page, size);
    }

    @GetMapping("/{id}")
    public OrderDto get(@PathVariable String id) {
        return orderService.get(id, SecurityUtils.currentUserId());
    }

    @PostMapping("/{id}/cancel")
    public OrderDto cancel(@PathVariable String id) {
        return orderService.cancel(id, SecurityUtils.currentUserId());
    }

    @PostMapping("/{id}/pay")
    public OrderDto pay(@PathVariable String id, @Valid @RequestBody PayRequest request) {
        return orderService.pay(id, SecurityUtils.currentUserId(), request);
    }

    @PostMapping("/{id}/status")
    public OrderDto updateStatus(@PathVariable String id, @Valid @RequestBody UpdateStatusRequest request) {
        return orderService.updateStatus(id, SecurityUtils.currentUserId(), request);
    }
}
