package com.medloop;

import com.fasterxml.jackson.databind.JsonNode;
import com.medloop.support.IntegrationTestBase;
import com.medloop.users.Role;
import com.medloop.users.User;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MvcResult;

import java.util.LinkedHashMap;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Critical scenario 9: OCR assists extraction and never silently invents missing expiry dates.
 */
class ScannerTests extends IntegrationTestBase {

    private JsonNode scan(String token, String filename, String contentType, byte[] bytes) throws Exception {
        MockMultipartFile file = new MockMultipartFile("file", filename, contentType, bytes);
        MvcResult result = mockMvc.perform(multipart(API + "/medicines/scan").file(file).header("Authorization", token))
                .andExpect(status().isCreated())
                .andReturn();
        return json.readTree(result.getResponse().getContentAsString());
    }

    @Test
    void noExpiryDateOnPackage_isNeverInvented_andMustBeEnteredManually() throws Exception {
        User consumer = createUser("Scanner User", "scanner@test.in", "9000000040", Role.CONSUMER);
        createHousehold(consumer, "Scanner Family");
        String token = login(consumer.getEmail());

        JsonNode result = scan(token, "noexpiry.png", "image/png", new byte[]{1, 2, 3});
        assertThat(result.get("status").asText()).isEqualTo("NEEDS_REVIEW");
        assertThat(result.get("provider").asText()).isEqualTo("stub-demo");
        assertThat(result.get("demo").asBoolean()).isTrue();
        assertThat(result.get("extracted").get("expiryDate").isNull()).isTrue();
        assertThat(result.get("extracted").get("name").asText()).isEqualTo("Dolo 650 Tablet");
        assertThat(result.get("warnings").toString()).containsIgnoringCase("expiry");

        // Confirming a scan without an expiry date stores it as UNKNOWN — nothing is filled in for the user
        String scanId = result.get("scanId").asText();
        Map<String, Object> confirm = new LinkedHashMap<>();
        confirm.put("name", "Dolo 650 Tablet");
        confirm.put("strength", "650 mg");
        confirm.put("dosageForm", "TABLET");
        confirm.put("quantity", 10);
        confirm.put("unit", "tablets");
        confirm.put("category", "ANALGESIC");
        confirm.put("detailsConfirmed", true);
        mockMvc.perform(post(API + "/medicines/scan/" + scanId + "/confirm").header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(confirm)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.expiryDate").doesNotExist())
                .andExpect(jsonPath("$.expiryStatus").value("UNKNOWN"))
                .andExpect(jsonPath("$.detailsConfirmed").value(true));
    }

    @Test
    void lowConfidenceImage_isNotTrusted_andAsksForManualEntry() throws Exception {
        User consumer = createUser("Scanner User 2", "scanner2@test.in", "9000000041", Role.CONSUMER);
        createHousehold(consumer, "Scanner Family 2");
        String token = login(consumer.getEmail());

        JsonNode result = scan(token, "lowconf.png", "image/png", new byte[]{1, 2, 3});
        String status = result.get("status").asText();
        assertThat(status).isIn("LOW_CONFIDENCE", "FAILED");
        JsonNode extracted = result.get("extracted");
        if (!extracted.isNull()) {
            // Even if a provider returned low-confidence readings, they must not reach the user as trustworthy values
            assertThat(extracted.get("expiryDate").isNull()).isTrue();
            assertThat(extracted.get("name").isNull()).isTrue();
        }
        assertThat(result.get("warnings").toString()).containsIgnoringCase("manually");
    }

    @Test
    void highConfidenceDemoScan_returnsFieldsForReviewOnly_andRejectsBadFilesAndForeignScans() throws Exception {
        User consumer = createUser("Scanner User 3", "scanner3@test.in", "9000000042", Role.CONSUMER);
        User other = createUser("Other User", "scanner-other@test.in", "9000000043", Role.CONSUMER);
        createHousehold(consumer, "Scanner Family 3");
        String token = login(consumer.getEmail());
        String otherToken = login(other.getEmail());

        JsonNode result = scan(token, "dolo.png", "image/png", new byte[]{1, 2, 3});
        assertThat(result.get("status").asText()).isEqualTo("NEEDS_REVIEW");
        assertThat(result.get("extracted").get("name").asText()).isEqualTo("Dolo 650 Tablet");
        assertThat(result.get("extracted").get("expiryDate").asText()).isNotBlank();
        assertThat(result.get("demo").asBoolean()).isTrue();
        String scanId = result.get("scanId").asText();

        // Another user cannot confirm someone else's scan
        mockMvc.perform(post(API + "/medicines/scan/" + scanId + "/confirm").header("Authorization", otherToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(createMedicineBody("Stolen", null, 1))))
                .andExpect(status().isForbidden());

        // Unsuitable file types are rejected
        MockMultipartFile text = new MockMultipartFile("file", "notes.txt", "text/plain", "hello".getBytes());
        mockMvc.perform(multipart(API + "/medicines/scan").file(text).header("Authorization", token))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("UNSUPPORTED_FILE"));

        // Confirm once → medicine created with confirmed details; second confirm is rejected
        Map<String, Object> confirm = new LinkedHashMap<>(createMedicineBody("Dolo 650 Tablet", "2027-09-30", 10));
        confirm.put("detailsConfirmed", true);
        mockMvc.perform(post(API + "/medicines/scan/" + scanId + "/confirm").header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(confirm)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.expiryDate").value("2027-09-30"));
        mockMvc.perform(post(API + "/medicines/scan/" + scanId + "/confirm").header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(confirm)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("SCAN_ALREADY_CONFIRMED"));
        mockMvc.perform(get(API + "/medicines").header("Authorization", token))
                .andExpect(jsonPath("$.totalElements").value(1));
    }
}
