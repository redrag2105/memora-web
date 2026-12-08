# Nội dung MF01 để duyệt cho phiên bản v1

Bản nháp để chủ dự án và pháp lý duyệt. Các đoạn dưới dùng tiếng Anh theo giao diện Customer Web. Văn bản phát hành sẽ được ghi vào [bảng nội dung theo phiên bản](../lib/personalization-policy-content.ts).

## Trước khi đặt cọc

**Biometric personalization and your deposit**

If you choose Fingerprint or SoundWave personalization, the selected rings will require data to create the engraving. After your first payment, you will be asked to agree separately before a fingerprint is collected or a recording is uploaded.

If you pay the first deposit and then decide against giving the consent required for your selected personalization, that decision alone does not automatically entitle you to a refund of the deposit. Any refund rights or exceptions that apply by law still apply.

**Acknowledgement**: I have read the biometric personalization notice and the first-deposit terms.

## Sau khi cọc thành công · Fingerprint

**Consent to Fingerprint personalization**

I agree to let Memora collect my fingerprint at a Memora store and process it to prepare the engraving for the rings I select here. If I select two rings that share a source, one fingerprint will be used for those two rings.

## Sau khi cọc thành công · SoundWave

**Consent to SoundWave personalization**

I agree to let Memora process the recording I provide to prepare a SoundWave engraving for the rings I select here. I can choose the three-second section used for the engraving. If I select two rings that share a source, one recording will be used for those two rings.

## Chi tiết cần chốt trước khi phát hành

- Bên phụ trách dữ liệu, kênh liên hệ, phạm vi truy cập, thời hạn lưu, quyền rút lại hoặc xóa dữ liệu và cách thực hiện các quyền đó.
- Bản chữ dùng trên web cho thông báo trước cọc, xác nhận đã đọc và đồng ý riêng theo từng gói sau cọc.
- Customer Web đọc hai mã phiên bản từ `GET /personalization/policies/current`. Khi phát hành checkout thực, `POST /orders` gửi `preP1Acknowledgement` gồm `noticeVersion`, `privacyNoticeAcknowledged` và `p1NonrefundAcknowledged`. BE lưu thời điểm. Thao tác đồng ý sau cọc gửi `consentType`, `policyVersion` và đúng danh sách `ringItemIds` qua `POST /orders/{orderId}/consents`.
