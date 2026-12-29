package com.medloop.collection;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record PickupAddress(
        @NotBlank(message = "Address line is required") @Size(max = 160) String line1,
        @Size(max = 160) String line2,
        @NotBlank(message = "City is required") @Size(max = 80) String city,
        @NotBlank(message = "State is required") @Size(max = 80) String state,
        @NotBlank(message = "PIN code is required")
        @Pattern(regexp = "^[1-9][0-9]{5}$", message = "Enter a valid 6-digit PIN code") String pincode
) {
}
