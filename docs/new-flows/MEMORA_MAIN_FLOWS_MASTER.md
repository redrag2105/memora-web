# MEMORA — Tổng hợp Main Flow MF-01 đến MF-06

> **Historical customer-web copy.** Use [Portal main flows](../../../bioring-web-portal/docs/new-flow/) for the current product rules. [CURRENT_STATE](../CURRENT_STATE.md) records what is implemented locally and what still needs alignment.

> Source of truth nghiệp vụ sau baseline review ngày 18/09/2026. Context/Use Case diagrams được cập nhật ở bước cuối sau khi tài liệu text ổn định.

## 1. Actor model đã chốt

- **Customer**
- **Store Staff**
- **Administrator**
- **Manager**
- **Jeweler**
- **Delivery Staff**
- External technical entities: **Laser System**, **Fingerprint IoT Device (AS608 + ESP32)**, **PayOS Payment Gateway**.
- Recipient không phải system role; người nhận Digital Memory sử dụng authenticated Customer account được Order Owner cấp quyền.

## 2. Baseline rule R1–R14

- **R1 — Ring Blank size:** inventory theo template/material/standard stocked size; target size non-standard được resize/nong/bóp khi template/policy cho phép và phải có adjustment note/evidence.
- **R2 — Compatibility:** Ring Template định nghĩa material-size-Gemstone combinations hợp lệ.
- **R3 — Gemstone tracking:** hỗ trợ batch/lot Gemstone và individually tracked certified Gemstone kèm certificate/reference.
- **R4 — Fingerprint mockup:** trước capture chỉ xem fixed mockup; không move/rotate/scale.
- **R5 — Actual Fingerprint editing:** chỉ sau AS608 + ESP32 capture + accept/process/vectorize mới chỉnh actual fingerprint trong Engraving Surface.
- **R6 — Soundwave editing:** dùng waveform sinh từ chính audio Customer record/upload.
- **R7 — Pending team review:** explicit exclusion cho text/date/symbol/handwriting chưa đưa vào baseline hiện hành.
- **R8 — Engraving constraint:** FP/SW chỉ được sản xuất trong Engraving Surface mà Ring Template cho phép, gồm boundary/forbidden zone/tolerance.
- **R9 — Change after Manager Approval:** direct edit chỉ cho non-production data; physical design change bắt buộc Change Request + versioning/revalidation/repricing/re-approval trước Production Lock. Deposit/payment đã trả giữ làm credit; top-up/credit theo giá mới.
- **R10 — Memory Card PIN:** mỗi Ring Item/Memory Card có PIN riêng; Order Owner đặt khi activate sau handover và có thể change/reset sau authentication.
- **R11 — AI Guided Selling:** giữ dưới dạng LightRAG guided consultation/recommendation; AI không tự chốt config, price, approval hay Claim.
- **R12 — Pending team review:** Virtual Try-on chưa thuộc baseline hiện hành.
- **R13 — Pending team review:** Promotion/Discount Code chưa thuộc baseline hiện hành.
- **R14 — Share link:** hỗ trợ sanitized read-only product/Design Draft preview link; không lộ raw personalization, Customer/Order/Payment/Memory/PIN data và không chuyển ownership.

## 3. Chuỗi Main Flow

**MF-01 → MF-02 → MF-03 → MF-04 → MF-05 → MF-06**

## MF01

# 📌 MF-01 — Khám phá, Cấu hình và Hoàn thiện Design Draft

### A. Mục tiêu luồng nghiệp vụ

MF-01 là luồng đầu tiên trong hành trình đặt nhẫn Memora. Mục tiêu của luồng là giúp Customer khám phá sản phẩm, cấu hình từ một đến hai chiếc nhẫn, lựa chọn loại cá nhân hóa phù hợp và hoàn thiện một **Design Draft** — bản thiết kế nhẫn ở trạng thái nháp, chưa phải Order chính thức.

MF-01 phải cho phép Customer trải nghiệm và đưa ra quyết định thiết kế mà chưa bị buộc phải thanh toán hoặc cung cấp dữ liệu cá nhân hóa thật. Luồng này đồng thời phải chuẩn bị đầy đủ các thông tin cần thiết để khi Customer quyết định tiếp tục, Design Draft có thể được chuyển sang MF-02 để tạo Order và bắt đầu quy trình thu nguồn cá nhân hóa.

Giá trị kinh doanh chính của MF-01 gồm:

- Cho phép Customer khám phá và cấu hình sản phẩm trước khi cam kết mua.
- Hỗ trợ cả trải nghiệm trực tuyến và trải nghiệm có Store Staff hỗ trợ tại cửa hàng.
- Cho phép một Design Draft chứa từ một đến hai Ring Item.
- Cho phép từng Ring Item được cấu hình độc lập.
- Yêu cầu mỗi Ring Item chọn đúng một package cá nhân hóa.
- Xác định Source Plan trước khi Order được tạo nếu hai Ring Item dùng cùng package.
- Hiển thị **Estimated Price** — giá ước tính của Design Draft tại MF-01 — để Customer có cơ sở quyết định.
- Cho phép Customer lưu, tiếp tục hoặc chuyển Design Draft giữa các thiết bị theo chính sách của Memora.
- Không thu Fingerprint hoặc Soundwave thật trong MF-01.

---

### B. Điều kiện kích hoạt (Pre-conditions)

MF-01 có thể bắt đầu khi Customer truy cập Memora qua một trong các điểm vào được hỗ trợ, bao gồm:

- Trình duyệt web trên máy tính hoặc điện thoại.
- Ứng dụng cá nhân của Customer.
- Thiết bị hỗ trợ tại cửa hàng trong một phiên tư vấn trực tiếp với Store Staff.

Customer không bắt buộc phải đăng nhập ngay khi bắt đầu MF-01.

Customer có thể bắt đầu dưới một trong các trạng thái sau:

- **Guest:** người dùng chưa đăng nhập tài khoản Memora.
- **Authenticated Customer:** Customer đã đăng nhập và có tài khoản được xác định.
- **Walk-in Customer:** Customer đến trực tiếp cửa hàng và được Store Staff hỗ trợ trong quá trình cấu hình.

MF-01 chỉ yêu cầu Customer cung cấp những thông tin cần thiết cho việc cấu hình sản phẩm. Dữ liệu cá nhân hóa thật như Fingerprint hoặc Soundwave chưa được thu trong flow này.

---

### C. Các Chính sách & Quy tắc vận hành (Core Business Policies)

- **Chính sách Guest-first:** Memora phải cho phép Guest khám phá sản phẩm, cấu hình nhẫn, xem preview, xem Estimated Price và tạo Design Draft mà không bị bắt buộc đăng nhập ngay từ đầu. Việc yêu cầu đăng nhập chỉ xuất hiện khi Guest trực tuyến quyết định chuyển Design Draft thành Order.

- **Chính sách không ép cài ứng dụng:** Customer không được bị buộc phải cài native app để tiếp tục Design Draft. Khi cần chuyển Draft sang thiết bị khác, hệ thống phải ưu tiên trải nghiệm thuận tiện; nếu ứng dụng không khả dụng, Customer vẫn phải có phương án tiếp tục bằng Mobile Web hoặc kênh cá nhân được hỗ trợ.

- **Chính sách Walk-in không bắt buộc tạo tài khoản online:** Customer mua tại cửa hàng không bắt buộc phải tạo tài khoản trực tuyến chỉ để hoàn tất giao dịch. Trước khi Order được tạo, Memora phải xác minh chủ sở hữu Order theo chính sách nhận diện của cửa hàng, ví dụ thông qua tên, số điện thoại và phương thức xác minh phù hợp.

- **Chính sách chủ sở hữu Draft/Order:** Store Staff có thể hỗ trợ Customer cấu hình nhưng tài khoản của Staff không được trở thành chủ sở hữu Design Draft hoặc Order của Customer. Quyền sở hữu phải gắn với Customer đã được xác định.

- **Chính sách một Design Draft dùng chung cho mọi kênh:** Trải nghiệm online và tại cửa hàng phải cùng hội tụ vào một Design Draft. Walk-in không tạo một loại Draft riêng biệt. Việc Customer bắt đầu ở cửa hàng rồi tiếp tục trên điện thoại cá nhân, hoặc ngược lại, vẫn phải được xem là tiếp tục cùng một quá trình thiết kế.

- **Chính sách số lượng Ring Item:** Một Design Draft phải có tối thiểu một và tối đa hai **Ring Item**. Mỗi Ring Item đại diện cho một chiếc nhẫn vật lý riêng biệt.

- **Chính sách cấu hình độc lập theo Ring Item:** Mỗi Ring Item phải được cấu hình riêng theo các lựa chọn sản phẩm mà Memora hỗ trợ, ví dụ mẫu nhẫn, vật liệu, kích thước và package cá nhân hóa. Khi có hai Ring Item, Customer phải có khả năng xem từng chiếc riêng và xem tổng thể theo cặp để so sánh trước khi quyết định.

- **Chính sách Engraving Surface theo Ring Template:** Mỗi **Ring Template** phải định nghĩa sẵn vùng bề mặt được phép khắc laser — **Engraving Surface** — cùng boundary và các vùng cấm nếu có. Customer không được tự tạo một vùng khắc mới, chuyển phần khắc sang một bề mặt khác hoặc đặt personalization ở bất kỳ vị trí nào ngoài Engraving Surface mà Ring Template hỗ trợ.

- **Chính sách preview Fingerprint trước khi có source thật:** Ở MF-01, Fingerprint chỉ được hiển thị bằng một **fixed mockup/template** do Ring Template quy định để Customer xem trước. Customer **không được** di chuyển, xoay hoặc thay đổi tỷ lệ mockup này. Chỉ sau khi Fingerprint thật được capture, chấp nhận và xử lý ở MF-02 thì actual Fingerprint Design mới được phép chỉnh placement/scale/rotation trong Engraving Surface. Với Soundwave, MF-01 chưa có waveform thật; việc chỉnh placement chỉ bắt đầu ở MF-02 trên waveform được sinh từ chính audio Customer record/upload. Mọi placement thật sau đó vẫn phải nằm trong Engraving Surface và không vi phạm boundary/forbidden zone/tolerance.

- **Chính sách cấu hình Ring Blank/Material/Size/Gemstone:** Mỗi Ring Template phải định nghĩa các **material-size-Gemstone combination** được phép. Ring Blank được quản lý theo các **standard stocked sizes**; Customer có thể chọn target size không chuẩn nếu template/policy cho phép, nhưng target đó phải được đánh dấu để MF-04 thực hiện resize/nong/bóp có kiểm soát và bắt buộc ghi adjustment note/evidence. Gemstone chỉ được chọn từ option tương thích của template. Inventory hỗ trợ hai kiểu: Gemstone quản lý theo **batch/lot** và **certified Gemstone** quản lý từng viên kèm certificate/reference. MF-01 chỉ cấu hình/preview; việc resize và mount/set vật lý do Jeweler thực hiện ở MF-04.

- **Chính sách thêm Ring Item thứ hai:** Khi Customer thêm chiếc nhẫn thứ hai, Customer có thể bắt đầu cấu hình mới hoặc sao chép các lựa chọn thiết kế cơ bản từ Ring Item đầu tiên để tiết kiệm thời gian. Việc sao chép cấu hình không được đồng nghĩa với việc sao chép nguồn cá nhân hóa thật, Consent hoặc phê duyệt cá nhân hóa.

- **Chính sách một package cho một Ring Item:** Mỗi Ring Item phải chọn đúng một package cá nhân hóa:
  - **FINGERPRINT:** package sử dụng dấu vân tay làm nguồn cá nhân hóa.
  - **SOUNDWAVE:** package sử dụng audio/sóng âm làm nguồn cá nhân hóa.

  Một Ring Item không được đồng thời sử dụng cả hai package trong phạm vi hiện tại.

- **Chính sách các tổ hợp package hợp lệ:** Với một hoặc hai Ring Item, MF-01 phải hỗ trợ đầy đủ các trường hợp kinh doanh sau:
  - Một Ring Item Fingerprint.
  - Một Ring Item Soundwave.
  - Hai Ring Item đều Fingerprint.
  - Hai Ring Item đều Soundwave.
  - Ring Item 1 Fingerprint và Ring Item 2 Soundwave.
  - Ring Item 1 Soundwave và Ring Item 2 Fingerprint.

- **Chính sách Source Plan:** **Source Plan** là cách xác định việc hai Ring Item có dùng chung hay dùng riêng nguồn cá nhân hóa. Source Plan phải được quyết định ngay trong MF-01 khi Design Draft có hai Ring Item cùng package.

- **Chính sách SHARED:** **SHARED** nghĩa là hai Ring Item cùng package sẽ sử dụng chung một personalization source trong MF-02. Ví dụ, hai nhẫn Fingerprint có thể dùng cùng một dấu vân tay hoặc hai nhẫn Soundwave có thể dùng cùng một audio. Customer phải chủ động chọn việc áp dụng cùng một source cho cả hai Ring Item; Memora không được tự suy đoán.

- **Chính sách SEPARATE:** **SEPARATE** nghĩa là mỗi Ring Item sử dụng một personalization source riêng. Nếu Customer chọn SEPARATE, MF-02 phải thu đủ nguồn riêng cho từng Ring Item trước khi Order được phép sang Design Phase.

- **Chính sách khác package:** Nếu hai Ring Item dùng hai package khác nhau, Source Plan luôn được hiểu là SEPARATE vì Fingerprint và Soundwave là hai loại nguồn khác nhau và không thể dùng chung.

- **Chính sách chưa thu nguồn thật ở MF-01:** MF-01 chỉ ghi nhận Customer dự định sử dụng loại nguồn nào và theo Source Plan nào. Memora không được yêu cầu lấy Fingerprint thật hoặc thu Audio thật trong flow này. Việc thu nguồn chỉ bắt đầu ở MF-02 sau khi Order được tạo và các điều kiện thanh toán cần thiết đã hoàn tất.

- **Chính sách Estimated Price:** **Estimated Price** là giá ước tính của Design Draft tại MF-01. Giá này được tính dựa trên cấu hình hiện tại của Ring Item, package, số lượng nhẫn và Source Plan nếu có. Estimated Price chỉ có mục đích hỗ trợ quyết định mua và không phải báo giá chính thức của Order.

- **Chính sách cập nhật giá theo cấu hình:** Khi Customer thay đổi cấu hình có ảnh hưởng đến giá, Estimated Price phải được cập nhật để phản ánh phiên bản Draft hiện tại. Customer phải nhìn thấy mức giá ước tính mới trước khi quyết định tiếp tục.

- **Chính sách Save & Resume:** Customer phải có khả năng lưu và tiếp tục Design Draft theo chính sách được áp dụng cho trạng thái Guest hoặc Customer đã đăng nhập. Draft chưa hoàn thành không được tự động chuyển thành Order.

- **Chính sách chuyển Draft giữa thiết bị:** Guest có thể sử dụng cơ chế handoff một lần, ví dụ QR, để tiếp tục cùng Design Draft trên thiết bị cá nhân khác. **Handoff** là việc chuyển quyền tiếp tục cùng một Draft sang thiết bị khác mà không tạo một Draft mới.

- **Chính sách tránh chiếm quyền Draft:** Nếu Guest mở handoff trên một thiết bị đang đăng nhập tài khoản Memora, hệ thống phải yêu cầu xác nhận rõ trước khi liên kết hoặc nhận Draft vào tài khoản đó. Draft không được âm thầm chuyển quyền sở hữu chỉ vì thiết bị đã có người đăng nhập.

- **Chính sách Design Code dự phòng:** **Design Code** là mã khôi phục hoặc tiếp tục Design Draft khi phương án handoff chính không khả dụng. Design Code là phương án dự phòng, không phải trải nghiệm chuyển Draft mặc định.

- **Chính sách Store Tablet:** Thiết bị dùng chung tại cửa hàng chỉ là công cụ hỗ trợ tương tác trong phiên hiện tại. Store Tablet không được xem là nơi lưu giữ lâu dài Design Draft của Customer. Nếu Customer muốn tiếp tục sau khi rời cửa hàng, Draft phải được chuyển về kênh cá nhân hoặc được liên kết với Customer đã xác minh.

- **Chính sách AI Guided Selling / LightRAG:** Memora giữ AI Guided Selling dưới dạng **guided consultation**. AI có thể hỏi nhu cầu, occasion, budget range, style/material/Gemstone preference và gợi ý các Ring Template/configuration tương thích dựa trên knowledge đã được duyệt. AI chỉ đưa recommendation; không được tự áp dụng lựa chọn vào Draft, tự đặt giá, tự chọn package/Source Plan, tự approve design hoặc quyết định Claim. Customer phải chủ động chọn/Apply recommendation.

- **Chính sách quyền quyết định cuối cùng:** Mọi lựa chọn ảnh hưởng trực tiếp đến sản phẩm, package, Source Plan và việc chuyển sang Order phải do Customer xác nhận. Gợi ý của Store Staff hoặc trợ lý AI không được xem là Customer Approval.

- **Chính sách Share Product / Design Preview:** Customer có thể tạo **read-only share link** cho Ring Template hoặc Design Draft preview. Share link chỉ hiển thị dữ liệu preview đã được sanitize; không chuyển ownership và không được lộ raw Fingerprint/Soundwave source, Customer/Order/Payment data, Digital Memory content, PIN/access credential hoặc dữ liệu nhạy cảm khác. Customer có thể revoke link theo policy.

- **Chính sách chuyển sang MF-02:** Khi Customer chọn “Continue to Order”, Memora phải kiểm tra Design Draft đã đủ điều kiện tạo Order hay chưa. Với Guest online, Customer phải Login/Register trước khi Order được tạo. Với Walk-in, Customer không bắt buộc tạo tài khoản online nhưng chủ sở hữu Order phải được xác minh theo chính sách của cửa hàng.

- **Chính sách không phát sinh thanh toán trong MF-01:** MF-01 không thu Deposit hoặc bất kỳ payment milestone nào. Thanh toán chỉ bắt đầu sau khi Order được tạo ở MF-02 và Customer đã được cung cấp Provisional Quote.

---

### D. Quy tắc xử lý rủi ro & Ngoại lệ (Exception Handling)

- **Rủi ro Design Draft chưa đủ thông tin:** Nếu Customer chọn tiếp tục nhưng một Ring Item còn thiếu lựa chọn bắt buộc, Memora phải giữ Draft ở MF-01 và chỉ rõ phần còn thiếu. Order không được tạo từ một Draft chưa hợp lệ.

- **Rủi ro vượt quá hai Ring Item:** Nếu Customer đã có hai Ring Item, hệ thống không được cho phép thêm chiếc thứ ba trong cùng Design Draft. Customer phải hoàn tất hoặc tạo một hành trình đặt hàng khác theo chính sách kinh doanh.

- **Rủi ro Ring Item chưa có package:** Nếu một Ring Item chưa chọn Fingerprint hoặc Soundwave, Draft chưa đủ điều kiện chuyển thành Order. Customer phải hoàn tất lựa chọn package trước khi tiếp tục.

- **Rủi ro placement vượt Engraving Surface:** Nếu Customer đặt placeholder hoặc personalization preview ra ngoài Engraving Surface của Ring Template, Memora phải đánh dấu placement không hợp lệ và yêu cầu Customer điều chỉnh lại bên trong vùng cho phép. Hệ thống không được tự chuyển phần khắc sang bề mặt khác để làm Draft hợp lệ.

- **Rủi ro Gemstone không tương thích với template:** Nếu Customer chọn Gemstone không được Ring Template hỗ trợ, cấu hình phải bị từ chối và Customer phải chọn một option hợp lệ; không được giữ một tổ hợp mà sản xuất không thể thực hiện.

- **Rủi ro hai Ring Item cùng package nhưng chưa có Source Plan:** Nếu Customer chọn hai Fingerprint hoặc hai Soundwave nhưng chưa quyết định SHARED hay SEPARATE, Draft chưa được chuyển sang MF-02. Memora phải yêu cầu Customer xác nhận Source Plan trước.

- **Rủi ro Customer hiểu SHARED là cùng thiết kế:** Nếu Customer chọn SHARED, hệ thống phải giải thích rằng hai Ring Item chỉ dùng chung nguồn cá nhân hóa; mỗi nhẫn vẫn có Personalization Design, placement, approval và Memory riêng ở MF-02.

- **Rủi ro Customer đổi package sau khi đã chọn Source Plan:** Nếu việc đổi package làm Source Plan hiện tại không còn phù hợp, Memora phải yêu cầu Customer xác nhận lại Source Plan. Ví dụ, khi một cặp Soundwave SHARED được đổi thành Fingerprint + Soundwave, kế hoạch nguồn phải trở thành SEPARATE.

- **Rủi ro mất phiên Guest:** Nếu Guest chưa đăng nhập và phiên hiện tại không còn khả dụng, hệ thống phải ưu tiên phương án khôi phục Draft theo cơ chế đã hỗ trợ như handoff hoặc Design Code. Nếu không thể xác định đúng Draft, Memora không được tự ghép một Draft khác vào Customer.

- **Rủi ro handoff được mở bởi tài khoản không đúng người:** Nếu Draft Guest được mở trên thiết bị đã đăng nhập, Memora phải yêu cầu người dùng xác nhận trước khi Draft được gắn với tài khoản. Nếu không xác nhận, Draft phải tiếp tục ở trạng thái chưa được claim.

- **Rủi ro Store Staff thao tác thay Customer:** Store Staff có thể hướng dẫn và hỗ trợ cấu hình nhưng không được tự xác nhận package, Source Plan hoặc “Continue to Order” thay Customer khi chưa có sự đồng ý rõ ràng của Customer.

- **Rủi ro Staff account trở thành chủ Order:** Nếu phiên cấu hình tại cửa hàng đang chạy trên tài khoản Staff, Memora phải ngăn việc Staff account được ghi nhận là owner của Customer Draft hoặc Order. Chủ sở hữu phải là Customer đã được xác định.

- **Rủi ro giá ước tính thay đổi:** Nếu một thay đổi cấu hình làm Estimated Price thay đổi, Customer phải được nhìn thấy giá mới. Giá cũ không được tiếp tục hiển thị như giá hiện hành của Draft.

- **Rủi ro Customer hiểu Estimated Price là giá cuối cùng:** Trước khi Customer chuyển sang MF-02, Memora phải thể hiện rõ Estimated Price chỉ là giá ước tính ở giai đoạn thiết kế. Order ở MF-02 sẽ có Provisional Quote và giá cuối cùng được xác định ở giai đoạn sau.

- **Rủi ro Customer rời cửa hàng khi Draft chưa hoàn tất:** Walk-in Customer phải có lựa chọn tiếp tục Draft trên thiết bị cá nhân hoặc quay lại cửa hàng sau. Việc rời cửa hàng không được tự động tạo Order.

- **Rủi ro AI đưa ra khuyến nghị sai hoặc vượt quyền:** Nếu trợ lý tư vấn không có đủ cơ sở hoặc nội dung tư vấn mâu thuẫn với chính sách sản phẩm, hệ thống phải ưu tiên thông tin sản phẩm đã được Memora phê duyệt và chuyển Customer sang Store Staff hoặc kênh hỗ trợ phù hợp. AI không được tự thay đổi Draft để “sửa” lựa chọn của Customer.

---

### E. Điều kiện hoàn thành (Post-conditions)

MF-01 được xem là hoàn thành thành công khi Customer đã quyết định tiếp tục sang MF-02 và tất cả điều kiện sau được đáp ứng:

- Có một Design Draft hợp lệ.
- Design Draft có từ một đến hai Ring Item.
- Mỗi Ring Item đại diện cho một chiếc nhẫn vật lý riêng.
- Mỗi Ring Item đã có đầy đủ các lựa chọn cấu hình bắt buộc trong phạm vi MF-01.
- Ring Template của mỗi Ring Item đã xác định Engraving Surface hợp lệ; mọi placement preview hiện có đều nằm trong boundary cho phép.
- Nếu Ring Template có Gemstone, Gemstone option đã chọn phải tương thích với template.
- Mỗi Ring Item đã chọn đúng một package: Fingerprint hoặc Soundwave.
- Nếu có hai Ring Item cùng package, Source Plan SHARED hoặc SEPARATE đã được Customer xác nhận.
- Nếu hai Ring Item khác package, Source Plan đã được xác định là SEPARATE.
- Customer đã được xem Estimated Price của phiên bản Draft hiện tại.
- Không có Fingerprint hoặc Audio thật nào được thu trong MF-01.
- Với Guest online, Customer đã Login/Register trước khi tạo Order.
- Với Walk-in Customer, chủ sở hữu Order đã được xác minh theo chính sách cửa hàng; Customer không bị bắt buộc tạo tài khoản online.
- Design Draft sẵn sàng được chuyển sang MF-02 để tạo Order, tạo Provisional Quote, thu Deposit và bắt đầu Source Collection.
- MF-01 chưa tạo Order chính thức, chưa thu Deposit, chưa thu nguồn cá nhân hóa thật, chưa tạo Personalization Result và chưa tạo Memory Design.

---

---

## MF02

# 📌 MF-02 — Tạo Đơn Hàng, Thu Nguồn Cá Nhân Hóa, Thiết Kế Personalization & Memory

### A. Mục tiêu luồng nghiệp vụ

MF-02 bắt đầu khi Customer quyết định chuyển một **Design Draft** — bản thiết kế nhẫn đã được cấu hình ở MF-01 nhưng chưa phải đơn hàng chính thức — thành **Order** chính thức.

Mục tiêu của MF-02 là bảo đảm rằng Order được tạo đúng từ lựa chọn đã chốt ở MF-01, Customer hiểu rõ nghĩa vụ thanh toán, các nguồn cá nhân hóa được thu đúng người và đúng kênh, và toàn bộ thiết kế cá nhân hóa lẫn Memory được Customer xác nhận trước khi Order chuyển sang giai đoạn tiếp theo.

Luồng này phải đạt được các kết quả kinh doanh chính sau:

- Tạo Order gồm từ một đến hai **Ring Item**, trong đó mỗi Ring Item là một chiếc nhẫn vật lý.
- Giữ nguyên package và source plan đã được Customer chốt ở MF-01.
- Tạo **Provisional Quote** — báo giá tạm tính của Order tại MF-02 — và xác định khoản đặt cọc ban đầu.
- Xác định đầy đủ các **personalization source** — nguồn dữ liệu dùng để cá nhân hóa nhẫn, ví dụ dấu vân tay hoặc âm thanh — mà Order cần có.
- Thu, kiểm tra và xác nhận nguồn cá nhân hóa theo đúng package của từng Ring Item.
- Không cho Order bước sang giai đoạn thiết kế cho đến khi toàn bộ nguồn bắt buộc của Order đã hợp lệ.
- Tạo kết quả cá nhân hóa riêng cho từng Ring Item.
- Cho phép Customer thiết kế Memory riêng cho từng Ring Item.
- Yêu cầu Customer xác nhận Personalization Design và baseline Memory Design trước khi Order đủ điều kiện chuyển sang MF-03; đây chưa phải Production Lock.

---

### B. Điều kiện kích hoạt (Pre-conditions)

MF-02 chỉ được bắt đầu khi tất cả điều kiện sau đã được đáp ứng:

- Customer đã chọn hành động tiếp tục từ một Design Draft hợp lệ của MF-01 sang Order.
- Danh tính của Customer sở hữu Order đã được xác minh theo chính sách của Memora.
- Design Draft có tối thiểu một và tối đa hai Ring Item.
- Mỗi Ring Item đã chọn đúng một package cá nhân hóa:
  - **FINGERPRINT:** cá nhân hóa bằng dấu vân tay.
  - **SOUNDWAVE:** cá nhân hóa bằng âm thanh/sóng âm.
- Nếu Order có hai Ring Item cùng package, Customer đã chọn **Source Plan** — cách sử dụng nguồn cá nhân hóa — theo một trong hai phương án:
  - **SHARED:** hai Ring Item cùng sử dụng một nguồn cá nhân hóa.
  - **SEPARATE:** mỗi Ring Item sử dụng một nguồn cá nhân hóa riêng.
- Nếu hai Ring Item sử dụng hai package khác nhau, Source Plan mặc định là SEPARATE vì hai loại nguồn không thể dùng chung.
- Customer đã được xem **Estimated Price** — giá ước tính ở MF-01 — và hiểu rằng đây chưa phải báo giá cuối cùng.
- Các thông tin cấu hình chính của từng Ring Item như mẫu nhẫn, vật liệu, kích thước và package đã đủ để tạo Order.

---

### C. Các Chính sách & Quy tắc vận hành (Core Business Policies)

- **Chính sách chuyển Design Draft thành Order:** Khi Customer xác nhận tiếp tục đặt hàng, Memora phải tạo Order từ phiên bản Design Draft hợp lệ mới nhất. Mỗi Ring Item trong Draft phải được chuyển thành một Ring Item tương ứng trong Order. Hệ thống không được tự thay đổi mẫu nhẫn, vật liệu, kích thước, package hoặc source plan đã được Customer chốt.

- **Chính sách không chọn lại package:** Package đã được quyết định ở MF-01 và không được yêu cầu Customer chọn lại trong quá trình thu nguồn. Store Staff cũng không được tự chọn, thay đổi hoặc diễn giải lại package thay Customer. Package chỉ được thay đổi khi Customer chủ động yêu cầu sửa Order và chấp nhận các ảnh hưởng về giá, nguồn đã thu và tiến trình.

- **Chính sách báo giá tạm tính:** Sau khi Order được tạo, Memora phải tạo **Provisional Quote**, nghĩa là báo giá tạm tính của toàn bộ Order tại MF-02. Báo giá này được xây dựng dựa trên số lượng Ring Item, cấu hình từng nhẫn, package, Source Plan và chính sách giá đang áp dụng. Provisional Quote chưa phải **Final Quote** — báo giá cuối cùng của Order — vì giá cuối cùng chỉ được chốt khi các yếu tố cần thiết cho thiết kế và sản xuất đã được xác nhận.

- **Chính sách Order Total:** Mọi tỷ lệ thanh toán và phí hủy được tính trên **Order Total**, nghĩa là tổng giá trị của toàn bộ Order tại mốc giá đang áp dụng, không tính độc lập theo từng Ring Item. Trước Production Lock, nếu Customer thay đổi cấu hình hợp lệ làm giá thay đổi, Order Total hiện hành và các nghĩa vụ thanh toán chưa đến hạn phải được tính lại theo phiên bản mới; các khoản đã thanh toán vẫn được giữ như payment credit của chính Order đó.

- **Chính sách kế hoạch thanh toán 30% → 40% → 30%:** Order sử dụng ba mốc thanh toán trên tổng giá trị Order:
  - Đợt 1 là **Deposit** — khoản đặt cọc ban đầu — bằng 30% Order Total. Khoản này được thanh toán sau khi Customer xem Provisional Quote và trước khi bắt đầu thu nguồn cá nhân hóa.
  - Đợt 2 bằng 40% Order Total. Khoản này chỉ được yêu cầu ở MF-03 sau khi toàn bộ nguồn bắt buộc đã hợp lệ, Production Design đã được Manager Approve, Customer đã Final Confirmation và Final Quote đã được xác nhận. Baseline Memory Design phải tồn tại nhưng không phải đối tượng Production Lock. Sau đợt này, tổng số tiền đã thanh toán đạt 70% Order Total.
  - Đợt 3 bằng 30% Order Total còn lại. Khoản này được thanh toán sau khi sản phẩm hoàn tất kiểm tra chất lượng và trước khi giao hoặc bàn giao theo chính sách vận hành.
  - Nếu giá cuối cùng khác Provisional Quote, số tiền còn phải thanh toán phải được điều chỉnh dựa trên Final Quote và số tiền Customer đã thanh toán thực tế; Customer không được thanh toán vượt quá tổng giá trị cuối cùng của Order.

- **Chính sách mở quyền thu nguồn:** Source Collection — quá trình thu nguồn cá nhân hóa — chỉ được bắt đầu sau khi Deposit 30% đã được ghi nhận thành công. Việc Customer đã tạo Order nhưng chưa hoàn tất Deposit không đủ điều kiện để bắt đầu lấy dấu vân tay hoặc tiếp nhận audio.

- **Chính sách Deposit không phải Design Lock:** Payment 1 — Deposit 30% — là điều kiện để Memora bắt đầu Source Collection và thực hiện dịch vụ thiết kế cá nhân hóa; **Deposit không khóa Production Design**. Sau Deposit và **trước Manager Approval**, Customer có thể yêu cầu thay đổi Ring Template/phôi, material, size, Gemstone option, package, Source Plan hoặc lựa chọn thiết kế hợp lệ; mỗi thay đổi tạo một **Order/Design Version mới** và giữ phiên bản cũ để audit. Nếu Manager Request Changes, Customer cũng có thể chỉnh phiên bản mới theo yêu cầu rồi resubmit. **Sau Manager Approval**, physical-design change phải dùng Change Request của MF-03 thay vì chỉnh trực tiếp. Production Design chỉ được khóa tại MF-03 sau Manager Approval, Customer Final Confirmation, Final Quote và Payment 2.

- **Chính sách đánh giá ảnh hưởng khi thay đổi sau Deposit:** Mỗi thay đổi trước Production Lock phải được Memora đánh giá lại về product compatibility, manufacturability, Engraving Surface, source compatibility, Consent, giá và tiến trình. Nếu thay Ring Template làm Engraving Surface khác, placement cũ không được tự động giữ; Customer phải xem lại 3D preview và đặt lại personalization bên trong vùng khắc của template mới. Nếu thay package hoặc Source Plan làm source đã thu không còn phù hợp, chỉ phần source bị ảnh hưởng phải được thu/xác nhận lại; source vẫn tương thích được giữ nguyên.

- **Chính sách Re-price sau Deposit:** Khi một thay đổi hợp lệ làm Order Total thay đổi trước Production Lock, Memora phải tạo lại Provisional Quote hoặc quote hiện hành tương ứng với phiên bản mới. **Required Deposit Coverage** được xác định bằng 30% của Current Order Total. Nếu tổng tiền đã thanh toán nhỏ hơn mức này, Customer phải top-up phần chênh lệch trước khi tiếp tục các bước dịch vụ bị ảnh hưởng. Nếu tổng tiền đã thanh toán lớn hơn 30% của Current Order Total do giá giảm, phần dư không tự động hoàn ngay mà được giữ như **payment credit** để bù vào Payment 2 hoặc số dư còn lại, trừ khi cancellation/refund policy yêu cầu xử lý khác.

- **Chính sách số dư sau thay đổi:** Sau mỗi lần re-price, Memora phải tính nghĩa vụ tài chính dựa trên **Current Order Total** và toàn bộ payment/refund đã ghi nhận. Hệ thống không được thu lại phần đã thanh toán. Số tiền còn phải thu được xác định từ Current Order Total trừ đi net payment đã được ghi nhận; payment credit phải được áp dụng trước khi tạo yêu cầu thanh toán tiếp theo.

- **Chính sách xác định số lượng nguồn cần thu:** Memora phải xác định toàn bộ nguồn cần thiết cho Order từ package và Source Plan đã chốt:
  - Một Ring Item Fingerprint cần một nguồn dấu vân tay hợp lệ.
  - Một Ring Item Soundwave cần một nguồn audio hợp lệ.
  - Hai Fingerprint theo SHARED cần một nguồn dấu vân tay dùng chung cho cả hai Ring Item.
  - Hai Fingerprint theo SEPARATE cần hai nguồn dấu vân tay độc lập.
  - Hai Soundwave theo SHARED cần một nguồn audio dùng chung cho cả hai Ring Item.
  - Hai Soundwave theo SEPARATE cần hai nguồn audio độc lập.
  - Fingerprint + Soundwave hoặc Soundwave + Fingerprint luôn cần một nguồn dấu vân tay và một nguồn audio riêng.

- **Chính sách quyền cung cấp personalization source:** Trong MF-02, chỉ **Customer sở hữu Order** được quyền cung cấp nguồn Soundwave. Customer phải trực tiếp record hoặc upload Audio từ thiết bị cá nhân của mình. Không cho phép người khác cung cấp Audio thay Customer và Store Staff không được upload hoặc lựa chọn Soundwave thay Customer.

- **Chính sách Fingerprint do Store Staff thực hiện:** Fingerprint không được Customer tự upload. Nguồn Fingerprint chỉ được lấy trực tiếp tại cửa hàng bởi Store Staff thông qua thiết bị được Memora hỗ trợ. Store Staff có trách nhiệm xác định đúng Customer, đúng Order và đúng Ring Item trước khi capture, sau đó gán Fingerprint đã được chấp nhận vào đúng Ring Item của Customer.

- **Chính sách actual Fingerprint Design sau capture:** Trước khi có source thật, fixed Fingerprint mockup của MF-01 chỉ dùng để xem. Sau khi AS608 + ESP32 capture thành công, source được quality-check, clean/process/vectorize và gán đúng Ring Item, Memora mới tạo actual Fingerprint Design. Customer chỉ được chỉnh position/scale/rotation của **actual processed fingerprint** bên trong Engraving Surface được Ring Template cho phép.

- **Chính sách actual Soundwave Design:** Customer phải trực tiếp record/upload audio hợp lệ. Memora decode/normalize và sinh waveform từ **chính audio đó**; waveform này là đối tượng được dùng cho preview và chỉnh position/scale/rotation trong Engraving Surface. Không dùng waveform placeholder khác làm production design.

- **Chính sách Consent:** **Consent** là sự đồng ý của Customer cho phép Memora thu và sử dụng personalization source cho Order. Consent phải được hoàn tất trước khi thu Fingerprint hoặc tiếp nhận Soundwave thật. Nếu một source được dùng chung cho hai Ring Item theo Source Plan SHARED, Consent phải bao phủ việc sử dụng source đó cho cả hai Ring Item.

- **Chính sách thu Fingerprint:** Nguồn Fingerprint chỉ được lấy trực tiếp tại cửa hàng bởi Store Staff. Store Staff phải xác nhận đúng Customer, đúng Order và đúng Ring Item trước khi bắt đầu capture. Sau khi mẫu đạt yêu cầu chất lượng, Store Staff gán Fingerprint đó vào đúng Ring Item của Customer. Customer không tự upload Fingerprint vào hệ thống.

- **Chính sách thu Soundwave:** Chỉ Customer sở hữu Order được quyền ghi âm hoặc upload Soundwave từ thiết bị cá nhân của mình. Store Staff không được ghi âm, lựa chọn hoặc upload Audio thay Customer. Thiết bị dùng chung tại cửa hàng chỉ được dùng để hỗ trợ handoff, ví dụ hiển thị mã để Customer mở quy trình Soundwave trên điện thoại cá nhân.

- **Chính sách tiếp nhận Soundwave:** Việc Customer mở màn hình ghi âm, đang ghi âm hoặc nghe thử trên thiết bị cá nhân chưa được xem là Memora đã tiếp nhận nguồn. Audio chỉ được xem là đã được Memora tiếp nhận khi chính Customer xác nhận gửi và Audio đạt điều kiện tiếp nhận.

- **Chính sách nguồn dùng chung:** SHARED chỉ có nghĩa là hai Ring Item cùng sử dụng một nguồn gốc. SHARED không có nghĩa là hai Ring Item có cùng thiết kế cuối, cùng vị trí, cùng kích thước thể hiện hoặc cùng Memory. Mỗi Ring Item vẫn phải có kết quả cá nhân hóa, thiết kế và phê duyệt riêng.

- **Chính sách Source Completion Gate:** **Source Completion Gate** là điều kiện bắt buộc ở cấp Order trước khi bước sang Design Phase. Order chỉ được phép tiếp tục khi tất cả nguồn bắt buộc theo package và Source Plan đều hợp lệ. Nếu một nguồn đã hoàn tất nhưng nguồn khác còn thiếu, nguồn đã hoàn tất phải được giữ nguyên và Order tiếp tục chờ nguồn còn lại; Customer không phải thu lại nguồn đã đạt yêu cầu.

- **Chính sách tách biệt giữa tiến trình và phí hủy:** Việc Memora đã tiếp nhận ít nhất một nguồn không có nghĩa Order đã đủ điều kiện sang Design Phase. Ví dụ, với Order gồm Fingerprint + Soundwave, Fingerprint có thể đã hợp lệ nhưng audio còn thiếu. Order vẫn phải chờ audio, tuy nhiên mốc phí hủy đã thay đổi vì Memora đã bắt đầu thực hiện dịch vụ cá nhân hóa.

- **Chính sách Personalization Design:** Sau khi toàn bộ nguồn bắt buộc đã hợp lệ, Memora mới được tạo **Personalization Result** — kết quả cá nhân hóa được tạo từ nguồn của từng Ring Item. Mỗi Ring Item phải có kết quả riêng ngay cả khi hai Ring Item dùng chung source. Ring Template của Ring Item quy định sẵn **Engraving Surface** được phép khắc; Customer chỉ được tinh chỉnh vị trí, tỷ lệ và hướng của Personalization Result **bên trong Engraving Surface đó**. Customer không được chọn một bề mặt khắc khác hoặc đặt nội dung vượt boundary/vùng cấm của template.

- **Chính sách Gemstone trong thiết kế:** Nếu Ring Template có Gemstone, Personalization Design chỉ thể hiện Gemstone option đã chọn và vị trí/kiểu lắp theo template. Gemstone không phải bề mặt personalization trong phạm vi hiện tại; việc mount/set Gemstone vật lý do Jeweler thực hiện ở MF-04.

- **Chính sách Memory Design:** Mỗi Ring Item có một Memory riêng. **Memory Design** là nội dung ký ức số gắn với Ring Item, có thể bao gồm tên Memory, lời nhắn, hình ảnh, nội dung media hoặc các thành phần khác được sản phẩm hỗ trợ. SHARED source không kéo theo shared Memory. MF-02 tạo baseline Memory Design để Order đủ điều kiện đi tiếp, nhưng Memory Design là dữ liệu số tách biệt với Production Design và **không bị khóa bởi Production Lock ở MF-03**. Order Owner vẫn có thể cập nhật nội dung Memory được policy cho phép ở các giai đoạn sau, miễn thay đổi đó không làm thay đổi personalization source, engraving target hoặc Production Package đã khóa. Việc kích hoạt/cấp quyền Memory thuộc giai đoạn sau.

- **Chính sách chủ sở hữu và chia sẻ Digital Memory:** Customer sở hữu Order là **Order Owner** và giữ quyền quản lý mặc định đối với Digital Memory được tạo trong Order. Việc một Ring Item được tặng hoặc giao cho người khác không tự động chuyển quyền sở hữu Order hay làm Order Owner mất quyền xem Memory. Ở giai đoạn phù hợp, Order Owner có thể cấp quyền truy cập Memory cho một Customer account khác. Quyền này là quyền trên từng Memory/Experience Binding, không tạo một system role riêng tên Recipient.

- **Chính sách Customer Approval:** Customer phải xem và xác nhận riêng Personalization Design và baseline Memory Design của từng Ring Item. Việc xác nhận Ring Item 1 không tự động xác nhận Ring Item 2. Xác nhận trong MF-02 là điều kiện để chuyển sang review, **không phải Production Lock** và không thay thế Manager Approval hoặc Customer Final Confirmation ở MF-03.

- **Chính sách thay đổi Order sau khi đã tạo:** Trước khi có Manager Approval, hoặc khi Manager đã Request Changes và Order quay lại chỉnh sửa, Customer có thể yêu cầu thay Ring Template/phôi, material, size, Gemstone option, package, Source Plan hoặc cấu hình thiết kế khác. Memora phải tạo phiên bản mới, đánh giá lại phần bị ảnh hưởng và cập nhật quote. Nếu source vẫn tương thích thì được giữ; nếu source/Consent/Engraving Surface/placement không còn phù hợp thì chỉ phần bị ảnh hưởng phải làm lại. **Sau Manager Approval**, physical-design change không còn là chỉnh sửa trực tiếp trong MF-02 mà phải đi qua Change Request policy của MF-03.

- **Chính sách hủy Order trước khi thanh toán:** Nếu Customer hủy trước khi thanh toán Deposit, phí hủy bằng 0% Order Total.

- **Chính sách hủy sau Deposit nhưng trước khi Memora tiếp nhận nguồn:** Nếu Customer đã thanh toán Deposit 30% nhưng Memora chưa tiếp nhận bất kỳ nguồn cá nhân hóa nào, phí hủy bằng 10% Order Total. Phần tiền đã thanh toán vượt quá mức phí này phải được hoàn lại theo chính sách hoàn tiền.

- **Chính sách hủy sau khi đã tiếp nhận ít nhất một nguồn:** Khi Memora đã tiếp nhận ít nhất một nguồn cá nhân hóa hợp lệ, phí hủy bằng 30% Order Total. Từ thời điểm này, Deposit 30% trở thành khoản không hoàn lại.

- **Chính sách hủy sau khi Customer xác nhận thiết kế trong MF-02:** Việc Customer xác nhận Personalization Design và baseline Memory Design ở MF-02 chưa làm phát sinh mốc cancellation 50% nếu MF-03 chưa hoàn tất Manager Approval + Customer Final Confirmation. Mốc 50% chỉ áp dụng theo MF-03 sau khi hai điều kiện duyệt cuối này đã hoàn tất nhưng Production chưa bắt đầu.

- **Chính sách hủy khi sản xuất đã bắt đầu:** Khi sản xuất vật lý đã bắt đầu, phí hủy bằng 70% Order Total. Hai khoản thanh toán đầu tiên, tổng cộng 70%, không được hoàn lại.

- **Chính sách hủy khi sản phẩm đã hoàn tất:** Khi sản phẩm đã hoàn tất sản xuất và đạt **QC PASS** — nghĩa là vượt qua kiểm tra chất lượng của Memora — phí hủy bằng 100% Order Total và không phát sinh hoàn tiền do hủy Order.

- **Chính sách trách nhiệm của Store Staff:** Store Staff chỉ được hỗ trợ các hoạt động được giao cho cửa hàng, đặc biệt là xác nhận Order, hỗ trợ Customer và thu Fingerprint. Store Staff không được tự thay package, Source Plan, xác nhận Personalization Design, xác nhận baseline Memory Design hoặc cung cấp Soundwave thay Customer.

---

### D. Quy tắc xử lý rủi ro & Ngoại lệ (Exception Handling)

- **Rủi ro nguồn Fingerprint không đạt chất lượng:** Nếu mẫu dấu vân tay không đủ chất lượng, Memora phải yêu cầu lấy lại đúng nguồn đó tại cửa hàng. Order tiếp tục ở giai đoạn thu nguồn và không được đi sang Design Phase cho đến khi mẫu đạt yêu cầu.

- **Rủi ro Audio không hợp lệ:** Nếu Audio do Customer cung cấp không đạt yêu cầu, chính Customer phải ghi âm hoặc upload lại từ thiết bị cá nhân. Store Staff không được tạo, lựa chọn hoặc upload Audio thay Customer.

- **Rủi ro một nguồn trong kế hoạch SEPARATE bị lỗi:** Nếu Order cần hai nguồn riêng nhưng chỉ một nguồn bị lỗi, nguồn hợp lệ phải được giữ nguyên. Chỉ nguồn bị lỗi cần được thu lại. Order chưa được sang Design Phase cho đến khi tất cả nguồn bắt buộc đều hợp lệ.

- **Rủi ro nguồn SHARED bị lỗi:** Nếu một shared source không đạt yêu cầu, tất cả Ring Item đang phụ thuộc vào nguồn đó đều chưa đủ điều kiện cá nhân hóa. Customer phải cung cấp lại shared source trước khi Order tiếp tục.

- **Rủi ro Customer rời khỏi quy trình trước khi thu đủ nguồn:** Customer không bắt buộc hoàn tất toàn bộ source trong một lần. Memora phải giữ lại những nguồn đã hợp lệ và cho phép Customer tiếp tục phần còn thiếu sau. Order vẫn ở trạng thái chờ nguồn và chưa được tạo Personalization Result.

- **Rủi ro chọn nhầm Order hoặc Ring Item tại cửa hàng:** Trước khi thu Fingerprint, Store Staff phải xác nhận rõ Order, Ring Item, package và tình trạng Consent. Nếu có bất kỳ mâu thuẫn nào, quá trình lấy mẫu phải dừng cho đến khi thông tin được xác minh.

- **Rủi ro Consent chưa hợp lệ:** Nếu Consent của Customer chưa có, đã hết hiệu lực hoặc không bao phủ đúng mục đích sử dụng, Memora không được thu hoặc tiếp tục xử lý source liên quan. Với shared source, Consent phải bao phủ cả hai Ring Item sử dụng source đó.

- **Rủi ro Customer đổi Package sau khi đã có nguồn:** Nếu package mới không tương thích với nguồn đã thu, nguồn cũ không được tiếp tục sử dụng cho thiết kế mới. Order phải quay lại bước thu nguồn phù hợp và giá phải được đánh giá lại nếu thay đổi ảnh hưởng đến Provisional Quote hoặc Final Quote.

- **Rủi ro placement vượt vùng khắc:** Nếu Personalization Design vượt Engraving Surface, vùng cấm hoặc tolerance của Ring Template, thiết kế chưa đủ điều kiện submit sang MF-03. Customer phải điều chỉnh placement bên trong vùng đã được template quy định; Memora không được đổi sang một bề mặt khác thay Customer.

- **Rủi ro Gemstone không tương thích:** Nếu Gemstone option không còn tương thích với Ring Template/configuration hiện tại, Order phải dừng phần thiết kế liên quan và yêu cầu Customer chọn một option hợp lệ trước khi tiếp tục.

- **Rủi ro Customer đổi SHARED sang SEPARATE:** Nếu Customer chuyển từ một nguồn dùng chung sang hai nguồn riêng, Order phải bổ sung nguồn còn thiếu trước khi được sang Design Phase. Nguồn đã có chỉ được giữ nếu vẫn đáp ứng đúng mục đích mới và Consent tương ứng.

- **Rủi ro Customer đổi SEPARATE sang SHARED:** Memora phải yêu cầu Customer xác nhận rõ nguồn nào được chọn làm nguồn dùng chung và bảo đảm Consent cho phép dùng nguồn đó cho cả hai Ring Item. Không được tự chọn một trong hai nguồn thay Customer.

- **Rủi ro thanh toán Deposit không thành công:** Nếu Payment 1 chưa hoàn tất, Memora không được mở Source Collection. Order được giữ lại để Customer thanh toán lại hoặc hủy theo chính sách phù hợp.

- **Rủi ro giá thay đổi sau Provisional Quote:** Nếu thay đổi Order làm phát sinh chênh lệch giá, Customer phải được thông báo trước khi tiếp tục và quote cũ phải mất hiệu lực đối với phiên bản mới. Nếu Current Order Total tăng và payment đã ghi nhận chưa đạt 30% của giá mới, Customer phải top-up phần thiếu để khôi phục Deposit Coverage. Nếu Current Order Total giảm và payment đã ghi nhận vượt 30% của giá mới, phần vượt được giữ như payment credit để trừ vào các milestone sau; không tự động tạo refund chỉ vì re-price.

- **Rủi ro đổi Ring Template/phôi sau Deposit:** Nếu template mới có Engraving Surface khác template cũ, placement/scale/rotation hiện tại phải được xem là cần re-validation và có thể phải đặt lại. Memora không được tự ánh xạ personalization sang một bề mặt khác nếu Customer chưa xác nhận preview mới.

- **Rủi ro thay đổi cấu hình sau khi đã thu source:** Nếu Customer đổi material, size hoặc Gemstone option nhưng source vẫn tương thích với package và thiết kế mới, source hợp lệ được giữ. Nếu Customer đổi package, Source Plan hoặc cấu hình làm source không còn phù hợp, Order phải quay lại đúng bước Source Collection bị ảnh hưởng; không yêu cầu thu lại các source vẫn còn hợp lệ.

- **Rủi ro hủy Order tại ranh giới giữa hai giai đoạn:** Phí hủy phải dựa trên mốc nghiệp vụ đã thực sự hoàn tất tại thời điểm yêu cầu hủy được chấp nhận. Ví dụ, Customer đang ghi âm nhưng chưa submit Audio thì chưa được xem là Memora đã tiếp nhận Soundwave; ngược lại, nếu Store Staff đã capture Fingerprint thành công và gán vào đúng Ring Item thì Order đã vượt qua mốc phí hủy 30%.

- **Rủi ro Order có nhiều Ring Item ở trạng thái khác nhau:** Tiến trình của từng Ring Item phải được giữ độc lập, nhưng quyền đi tiếp của Order được quyết định ở cấp Order. Một Ring Item hoàn tất sớm không được làm Order bỏ qua nguồn hoặc phê duyệt còn thiếu của Ring Item khác.

- **Rủi ro Customer chưa phê duyệt đầy đủ thiết kế:** Nếu một Ring Item đã được duyệt nhưng Ring Item còn lại chưa được duyệt, MF-02 chưa hoàn thành. Memora phải giữ nguyên phần đã được duyệt và yêu cầu Customer hoàn tất phần còn lại trước khi chuyển sang MF-03.

---

### E. Điều kiện hoàn thành (Post-conditions)

MF-02 được xem là hoàn thành thành công khi tất cả điều kiện sau được đáp ứng:

- Order chính thức đã được tạo từ Design Draft hợp lệ.
- Mỗi Ring Item trong Order vẫn giữ đúng package và Source Plan đã được Customer chốt hoặc đã được thay đổi hợp lệ theo chính sách.
- Customer đã xem Provisional Quote và Payment 1 — Deposit 30% — đã được hoàn tất trước khi thu source.
- Tất cả Consent bắt buộc đã hợp lệ.
- Tất cả personalization source bắt buộc của toàn Order đã được Memora tiếp nhận và đạt yêu cầu.
- Mỗi Ring Item đã có Personalization Result riêng.
- Mỗi Ring Item đã có Personalization Design riêng, placement nằm trong Engraving Surface của Ring Template và được Customer xác nhận.
- Nếu Ring Template có Gemstone, Gemstone option đã chọn tương thích với template.
- Mỗi Ring Item đã có baseline Memory Design riêng và được Customer xác nhận; nội dung số này chưa bị Production Lock và có thể tiếp tục được quản lý theo Memory policy ở các flow sau.
- Không còn Ring Item nào đang chờ source, chờ thiết kế hoặc chờ Customer xác nhận.
- Order đủ điều kiện chuyển sang MF-03 để xác nhận các bước tiếp theo như Final Quote, thanh toán tiếp theo và chuẩn bị sản xuất theo phạm vi của flow sau.
- MF-02 chưa kích hoạt/publish Memory cho người nhận, chưa thực hiện sản xuất vật lý và chưa giao hàng.

---

---

## MF03

# 📌 MF-03 — Review, Final Quote, Thanh toán và Khóa Thiết kế

### A. Mục tiêu luồng nghiệp vụ

MF-03 bắt đầu khi tất cả Ring Item của Order đã hoàn tất MF-02 và đạt trạng thái **READY_FOR_REVIEW** — nghĩa là nguồn cá nhân hóa cần thiết đã hợp lệ, Production Design/Personalization Design của từng Ring Item đã hoàn thiện trong phạm vi Ring Template cho phép, và baseline Memory Design đã tồn tại.

Mục tiêu của MF-03 là tạo một bước kiểm soát chính thức trước khi sản xuất, trong đó:

- Customer gửi phiên bản thiết kế hoàn chỉnh để xét duyệt.
- Manager review và quyết định phê duyệt hoặc yêu cầu chỉnh sửa.
- Memora xác định **Final Quote** — báo giá cuối cùng của Order sau khi các yếu tố ảnh hưởng đến giá đã được chốt.
- Customer thực hiện **Final Confirmation** — xác nhận cuối cùng rằng thiết kế và giá cuối cùng đúng với mong muốn trước khi sản xuất.
- Customer hoàn tất Payment 2 theo chính sách thanh toán.
- **Production Design** được khóa thành phiên bản sản xuất bất biến sau khi Manager Approval, Customer Final Confirmation, Final Quote và Payment 2 đều hợp lệ; phiên bản LOCKED không được mở khóa để sửa lại.
- Memory Design/Digital Memory content không thuộc Production Lock và được quản lý độc lập theo Memory policy.
- Order chỉ được chuyển sang MF-04 khi toàn bộ điều kiện duyệt, giá và thanh toán đã hoàn tất.

MF-03 là ranh giới giữa **thiết kế có thể chỉnh sửa** và **cam kết sản xuất**.

---

### B. Điều kiện kích hoạt (Pre-conditions)

MF-03 chỉ được bắt đầu khi tất cả điều kiện sau đã được đáp ứng:

- Order hợp lệ và chưa bị hủy.
- Order có từ một đến hai Ring Item.
- Mỗi Ring Item đã hoàn tất MF-02 và đạt trạng thái READY_FOR_REVIEW.
- Tất cả personalization source bắt buộc của Order đã hợp lệ.
- Mỗi Ring Item đã có Personalization Design hoàn chỉnh.
- Mỗi Ring Item đã có baseline Memory Design; nội dung số này không phải đối tượng Manager khóa để sản xuất.
- Customer đã review nội dung của từng Ring Item và xác nhận phiên bản hiện tại sẵn sàng gửi xét duyệt.
- Payment 1 — Deposit 30% Order Total — đã được thanh toán thành công từ MF-02.
- Không còn yêu cầu thu lại Fingerprint hoặc upload lại Soundwave đang chờ xử lý.
- Các Consent cần thiết vẫn còn hiệu lực đối với phiên bản được gửi xét duyệt.

---

### C. Các Chính sách & Quy tắc vận hành (Core Business Policies)

- **Chính sách Customer Submit:** Customer là người chịu trách nhiệm gửi **Production Design** vào quy trình xét duyệt chính thức. Submit for Review bao gồm các yếu tố ảnh hưởng trực tiếp đến sản xuất như Ring Template, material, size, Gemstone option nếu có, package, personalization source/result, Engraving Surface và placement. Baseline Memory Design có thể đi kèm để tham chiếu nhưng không thuộc phạm vi Production Lock. Store Staff có thể hỗ trợ Customer hiểu quy trình nhưng không được submit hoặc xác nhận thay Customer.

- **Chính sách Review Snapshot:** Khi Customer submit, Memora phải tạo một **Review Snapshot** — bản ghi cố định của đúng phiên bản thiết kế được gửi duyệt tại thời điểm đó. Mục đích là bảo đảm Customer và Manager đang xem cùng một phiên bản, tránh tình trạng thiết kế bị thay đổi trong lúc review.

- **Chính sách không thay đổi phiên bản đang được duyệt:** Khi một phiên bản đã được submit, Customer không được chỉnh sửa trực tiếp phiên bản đó trong lúc Manager đang review. Nếu cần thay đổi, Customer phải tạo một phiên bản thiết kế mới và gửi lại để xét duyệt.

- **Chính sách Manager Approval:** Manager là người có thẩm quyền xét duyệt Production Design trước sản xuất. Manager phải review đúng phiên bản Customer đã submit, bao gồm khả năng sản xuất của Ring Template, material/size, Gemstone option, đúng Engraving Surface, placement nằm hoàn toàn trong boundary/vùng cho phép và tính nhất quán giữa 3D preview với dữ liệu dùng để tạo Production Package. Manager đưa ra một trong hai quyết định:
  - **Approve:** phê duyệt Production Design để Order tiếp tục.
  - **Request Changes:** yêu cầu Customer chỉnh sửa trước khi có thể tiếp tục.

  Manager không được tự chỉnh sửa nội dung Customer đã thiết kế rồi phê duyệt thay Customer.

- **Chính sách lý do từ chối/yêu cầu chỉnh sửa:** Khi Manager chọn Request Changes, lý do phải được ghi rõ để Customer biết phần nào cần sửa. Yêu cầu chỉnh sửa phải gắn với tiêu chuẩn sản phẩm, khả năng sản xuất, chất lượng, nội dung hoặc chính sách kinh doanh cụ thể; không được từ chối mà không có lý do.

- **Chính sách resubmit sau chỉnh sửa:** Nếu Customer chỉnh sửa sau Request Changes, phiên bản mới phải được submit lại và trải qua review mới. Quyết định duyệt của phiên bản cũ không được tự động áp dụng cho phiên bản mới.

- **Chính sách lưu bằng chứng duyệt:** Các phiên bản đã từng được submit, quyết định của Manager và lý do Request Changes phải được giữ lại để có thể truy vết lịch sử xét duyệt. Phiên bản cũ không được sửa lại để làm mất dấu quyết định trước đó.

- **Chính sách Customer Final Confirmation và Manager Approval độc lập:** Việc Manager Approve không thay thế xác nhận của Customer, và xác nhận của Customer không thay thế Manager Approval. Hai bước này là hai bằng chứng độc lập:
  - Manager xác nhận thiết kế đủ điều kiện theo chính sách của Memora.
  - Customer xác nhận đây là phiên bản cuối cùng mà mình đồng ý đưa vào sản xuất.

- **Chính sách Final Quote:** Sau khi thiết kế được Manager phê duyệt và các yếu tố ảnh hưởng đến giá đã được chốt, Memora phải tạo **Final Quote** — báo giá cuối cùng của Order. Final Quote thay thế Provisional Quote của MF-02 làm căn cứ thanh toán tiếp theo.

- **Chính sách nội dung Final Quote:** Final Quote phải phản ánh toàn bộ chi phí cuối cùng của Order theo chính sách giá hiện hành, bao gồm giá từng Ring Item, package, chi phí xử lý nguồn nếu có, các lựa chọn bổ sung, giảm giá, thuế, phí giao hàng nếu áp dụng và các khoản Customer đã thanh toán trước đó.

- **Chính sách Order Total cuối cùng:** Trước Production Lock, nếu Customer thực hiện thay đổi hợp lệ làm ảnh hưởng giá thì Final Quote phải mất hiệu lực và được tạo lại từ phiên bản mới. Các khoản Customer đã thanh toán trước đó vẫn được giữ như payment credit của Order và phải được đối chiếu với Final Order Total mới. Sau khi Production Design đã LOCKED, Customer không được thay đổi các yếu tố sản xuất để làm thay đổi Order Total của phiên bản đang sản xuất; mọi ngoại lệ phải đi theo controlled change/cancellation policy và không được mở khóa phiên bản cũ.

- **Chính sách Payment 2 — 40%:** Payment 2 đại diện cho milestone tiếp theo để tổng nghĩa vụ đã thanh toán đạt **70% Final Order Total**. Khoản này chỉ được yêu cầu trong MF-03 sau khi:
  - Manager đã Approve phiên bản thiết kế cần sản xuất.
  - Final Quote đã được tạo từ phiên bản hiện hành.
  - Customer đã thực hiện Final Confirmation.

  Trong trường hợp không có re-price sau Deposit, Payment 2 tương đương **40% Final Order Total**. Nếu trước đó có payment credit do thay đổi cấu hình hoặc giảm giá, số tiền thực tế cần thu ở Payment 2 phải bằng phần còn thiếu để tổng net payment đạt 70% Final Order Total; hệ thống không được thu dư chỉ để giữ con số 40% danh nghĩa.

- **Chính sách không bắt đầu Production khi chưa đủ điều kiện thanh toán:** Việc Manager Approve hoặc Customer Final Confirmation riêng lẻ chưa đủ để Order sang sản xuất. Payment 2 phải được xác nhận thành công trước khi Order được khóa để chuyển sang MF-04.

- **Chính sách Deposit 30% không khóa thiết kế:** Payment 1 ở MF-02 chỉ xác nhận cam kết ban đầu và mở Source Collection/Personalization Design. Deposit 30% không tự làm Production Design bất biến. **Trước Manager Approval**, Customer có thể thay đổi các yếu tố physical design theo versioning/revalidation/repricing. **Sau Manager Approval**, Customer chỉ được cập nhật trực tiếp dữ liệu không ảnh hưởng production theo policy; mọi thay đổi Ring Template/phôi, material, size, Gemstone option, package/source, Engraving Surface hoặc placement phải tạo **Physical Design Change Request**.

- **Chính sách Deposit Coverage khi cấu hình thay đổi:** Nếu một thay đổi trước Production Lock làm Current Order Total tăng, Memora phải kiểm tra số tiền đã thanh toán có còn đạt tối thiểu 30% của Current Order Total hay không. Nếu thiếu, Customer phải top-up phần chênh lệch trước khi phiên bản mới tiếp tục review/finalization. Nếu giá giảm và số tiền đã trả vượt 30% của Current Order Total, phần vượt được giữ như payment credit và được áp dụng vào Payment 2 hoặc nghĩa vụ thanh toán sau đó.

- **Chính sách Physical Design Change Request sau Manager Approval:** Sau khi Manager đã Approve, Customer không được sửa trực tiếp physical design. Nếu muốn đổi Ring Template/phôi, material, size, Gemstone option, package/source, Engraving Surface hoặc placement, Customer phải tạo **Change Request**. Memora tạo Order/Design Version mới, giữ phiên bản cũ để audit, re-validate manufacturability/compatibility/source/Consent, re-price và làm mất hiệu lực các Review Snapshot/Manager Approval/Customer Final Confirmation/Final Quote bị ảnh hưởng. Phiên bản mới phải đi lại các gate tương ứng trước Production Lock. Các khoản đã thanh toán vẫn là payment credit của Order: giá tăng thì top-up theo coverage/milestone, giá giảm thì phần dư giữ làm credit trừ khi refund/cancellation policy quy định khác. Thay đổi dữ liệu không ảnh hưởng production có thể tiếp tục mà không cần Change Request nếu còn trong cut-off.

- **Phạm vi Production Lock:** Khi đủ gate để LOCKED, các yếu tố sau trở thành bất biến đối với phiên bản sản xuất: Ring Template/phôi, material, size, Gemstone option và cấu hình vật lý liên quan, personalization package, personalization source/result dùng cho sản xuất, engraving content, Engraving Surface, placement/scale/rotation trong vùng đó và Production Package phát sinh từ các dữ liệu này.

- **Chính sách chống ghi nhận thanh toán trùng lặp:** Một giao dịch thanh toán chỉ được ghi nhận một lần. Nếu Memora nhận cùng một xác nhận thanh toán nhiều lần hoặc nhận thông tin thanh toán không theo đúng thứ tự, hệ thống không được cộng tiền hai lần, tạo hai nghĩa vụ sản xuất hoặc làm trạng thái Order quay lùi.

- **Chính sách khóa thiết kế:** Sau khi Manager Approval, Customer Final Confirmation, Final Quote và Payment 2 đều hợp lệ, Memora phải chuyển phiên bản được duyệt sang trạng thái **LOCKED** — nghĩa là phiên bản đã được khóa để sản xuất và không còn được chỉnh sửa trực tiếp.

- **Chính sách bất biến sau khi khóa:** Phiên bản Production Design đã `LOCKED` **không được mở khóa, sửa tại chỗ rồi khóa lại**. Nếu phát sinh một ngoại lệ thật sự cần thay đổi yếu tố vật lý, Production Package/Work Order hiện tại phải bị void/cancel theo policy và thay đổi phải đi qua một controlled change hoặc Order/design cycle mới. Phiên bản LOCKED cũ vẫn được giữ nguyên để audit; không được ghi đè hoặc biến thành bản chỉnh sửa mới.

- **Chính sách dữ liệu còn được chỉnh sau Production Lock:** Production Lock không khóa dữ liệu không ảnh hưởng sản xuất. Order Owner vẫn có thể cập nhật **Digital Memory/Memory Card content** trong phạm vi Memory policy; thông tin liên hệ hoặc fulfillment có thể cập nhật trước cut-off tương ứng; quyền truy cập Memory có thể được cấp/thu hồi theo policy. Các thay đổi này không được phép thay thế personalization source, đổi Engraving Surface, đổi placement hoặc làm thay đổi Production Package đã khóa.

- **Chính sách Production Package:** Sau khi phiên bản được khóa, Memora phát hành **Production Package** — bộ thông tin sản xuất chính thức dùng làm căn cứ để MF-04 chế tác đúng phiên bản đã được duyệt. Production Package phải tương ứng chính xác với phiên bản LOCKED và tối thiểu tham chiếu đúng Ring Template, Engraving Surface, personalization vector/content, placement/scale/rotation đã duyệt, material/size và Gemstone option nếu có.

- **Chính sách Work Order:** **Work Order** là yêu cầu sản xuất chính thức được phát hành cho giai đoạn MF-04. Work Order chỉ được tạo khi Order đã hoàn tất toàn bộ gate của MF-03. Không được phát hành Work Order từ phiên bản chưa duyệt hoặc chưa thanh toán đủ milestone bắt buộc.

- **Chính sách Ready for Production:** Một Ring Item chỉ được chuyển sang **READY_FOR_PRODUCTION** — sẵn sàng cho sản xuất — khi phiên bản của item đó đã hoàn tất kiểm tra, được Manager duyệt, được Customer xác nhận cuối cùng, nằm trong Final Quote hợp lệ, đã đáp ứng payment milestone và đã được khóa thành phiên bản sản xuất.

- **Chính sách chuyển sang MF-04:** Order chỉ được chuyển sang MF-04 khi tất cả Ring Item cần sản xuất đều đạt READY_FOR_PRODUCTION. Một item đã sẵn sàng không được làm Order bỏ qua item còn đang chờ duyệt, chờ xác nhận hoặc chờ thanh toán.

- **Chính sách Payment 3 chưa phát sinh tại MF-03:** Payment 3 bằng 30% Order Total còn lại không được thu trong MF-03. Khoản này thuộc milestone sau khi sản xuất và QC hoàn tất, trước Delivery/Handover theo flow tương ứng.

- **Chính sách hủy trước khi hoàn tất duyệt cuối:** Nếu Customer hủy khi Order đã có source hợp lệ nhưng chưa hoàn tất Manager Approval và Customer Final Confirmation, Cancellation Fee tiếp tục áp dụng ở mức **30% Order Total** theo chính sách đã chốt.

- **Chính sách hủy sau khi thiết kế đã được duyệt cuối nhưng chưa Production:** Khi Manager Approval và Customer Final Confirmation đã hoàn tất nhưng Production chưa bắt đầu, Cancellation Fee bằng **50% Order Total**. Nếu Customer đã thanh toán tổng cộng 70%, phần tiền đã trả vượt quá mức phí hủy 50% phải được hoàn lại.

- **Chính sách hủy sau khi Production bắt đầu:** Khi MF-04 đã bắt đầu sản xuất vật lý, Cancellation Fee tăng lên **70% Order Total** theo chính sách lifecycle của Order.

---

### D. Quy tắc xử lý rủi ro & Ngoại lệ (Exception Handling)

- **Rủi ro Customer chỉnh sửa trong khi Manager đang review:** Nếu Customer muốn thay đổi thiết kế sau khi đã submit, phiên bản đang được review không được chỉnh sửa trực tiếp. Customer phải tạo phiên bản mới và submit lại để tránh Manager phê duyệt nhầm một phiên bản khác với phiên bản Customer nhìn thấy.

- **Rủi ro Manager đang xem phiên bản cũ:** Nếu thiết kế đã có phiên bản mới hơn so với phiên bản Manager đang review, Manager không được phê duyệt bản cũ như thể đó là phiên bản hiện hành. Quy trình phải yêu cầu tải và review đúng phiên bản mới nhất được Customer submit.

- **Rủi ro Manager yêu cầu chỉnh sửa:** Nếu Manager chọn Request Changes, Order không được đi tiếp đến khóa thiết kế. Customer phải sửa phần được yêu cầu và submit phiên bản mới. Các source đã hợp lệ vẫn được giữ nếu thay đổi không làm chúng mất tính phù hợp.

- **Rủi ro thay đổi ảnh hưởng đến source hoặc package:** Nếu thay đổi do Customer hoặc Manager yêu cầu làm personalization source hiện tại không còn phù hợp, Order phải quay lại bước thích hợp của MF-02 để thu hoặc xác nhận lại source trước khi quay lại MF-03.

- **Rủi ro thay đổi ảnh hưởng đến giá:** Nếu Customer thay đổi Ring Template/phôi, material, size, Gemstone option, package, Source Plan, design version hoặc lựa chọn khác làm thay đổi chi phí, Final Quote cũ phải mất hiệu lực. Memora phải tính lại quote từ phiên bản mới, đối chiếu toàn bộ payment đã ghi nhận và yêu cầu Customer xác nhận lại. Nếu giá tăng làm payment đã trả thấp hơn 30% Current Order Total, phải top-up Deposit Coverage trước khi tiếp tục. Nếu giá giảm tạo payment credit, credit phải được trừ vào Payment 2 hoặc số dư sau đó.

- **Rủi ro thay đổi làm mất hiệu lực review:** Nếu Customer thay đổi một yếu tố thuộc Production Design sau khi Manager đã review hoặc approve nhưng trước LOCKED, hệ thống phải xác định các bằng chứng bị ảnh hưởng và không được tái sử dụng approval/Final Confirmation của phiên bản cũ cho phiên bản mới. Thay đổi Ring Template làm Engraving Surface khác phải bắt buộc re-preview và re-validation placement trước khi resubmit.

- **Rủi ro Final Quote hết hiệu lực:** Nếu Final Quote không còn phản ánh đúng phiên bản thiết kế hoặc chính sách giá áp dụng, Order không được tiếp tục bằng quote cũ. Customer phải được xem và chấp nhận Final Quote mới.

- **Rủi ro thanh toán Payment 2 thất bại hoặc chưa hoàn tất:** Order phải ở trạng thái chờ thanh toán và không được khóa thiết kế, phát hành Work Order hoặc chuyển sang MF-04.

- **Rủi ro thanh toán bị ghi nhận nhiều lần:** Nếu cùng một khoản thanh toán được xác nhận lặp lại, Memora phải giữ nguyên tổng tiền đúng thực tế và không được tạo nghĩa vụ thanh toán hoặc sản xuất trùng.

- **Rủi ro Manager Approve nhưng Customer chưa Final Confirmation:** Order chưa đủ điều kiện khóa. Memora phải tiếp tục chờ Customer xác nhận cuối cùng.

- **Rủi ro Customer Final Confirmation nhưng Manager chưa Approve:** Order chưa đủ điều kiện khóa. Memora phải tiếp tục chờ quyết định của Manager.

- **Rủi ro placement hoặc surface không hợp lệ:** Nếu review phát hiện placement vượt Engraving Surface, dùng sai surfaceId hoặc vi phạm boundary/vùng cấm của Ring Template, Manager phải Request Changes trước khi Production Lock. Không được approve rồi dựa vào sản xuất để tự điều chỉnh vị trí sau đó.

- **Rủi ro phiên bản sản xuất không khớp phiên bản đã duyệt:** Nếu Production Package được chuẩn bị nhưng không khớp với phiên bản LOCKED đã được Customer và Manager xác nhận, Memora phải dừng phát hành Work Order. Không được cho sản xuất dựa trên dữ liệu không khớp.

- **Rủi ro chỉ một Ring Item được duyệt:** Nếu Order có hai Ring Item nhưng chỉ một item hoàn tất review, item còn lại vẫn phải hoàn tất MF-03. Order chưa được chuyển toàn bộ sang MF-04 chỉ vì một item đã READY_FOR_PRODUCTION, trừ khi sau này có chính sách fulfillment theo item cho phép xử lý tách biệt.

- **Rủi ro Customer hủy trong MF-03:** Memora phải xác định chính xác Order đang ở trước hay sau mốc Manager Approval + Customer Final Confirmation để áp dụng Cancellation Fee tương ứng. Việc hủy không được làm mất lịch sử thiết kế, thanh toán và quyết định duyệt cần giữ lại theo chính sách.

- **Rủi ro cần thay đổi sau khi LOCKED:** Một phiên bản LOCKED không được mở khóa rồi sửa và khóa lại. Nếu Customer yêu cầu thay đổi yếu tố vật lý, hệ thống phải từ chối chỉnh trực tiếp phiên bản hiện tại, đánh giá cancellation/controlled change policy, void các artifact sản xuất chưa dùng nếu cần và chỉ tạo một phiên bản/Order thay thế qua quy trình phê duyệt mới. Digital Memory content hoặc dữ liệu fulfillment còn trong cut-off có thể thay đổi độc lập mà không tác động Production Lock.

---

### E. Điều kiện hoàn thành (Post-conditions)

MF-03 được xem là hoàn thành thành công khi tất cả điều kiện sau được đáp ứng:

- Tất cả Ring Item đã được Customer submit để review.
- Mỗi Ring Item đã có Review Snapshot xác định rõ phiên bản được xét duyệt.
- Tất cả Ring Item đã được Manager Approve.
- Không còn Ring Item nào ở trạng thái Request Changes hoặc đang chờ resubmit.
- Final Quote của Order đã được tạo từ phiên bản thiết kế cuối cùng.
- Customer đã xem và chấp nhận Final Quote.
- Customer đã thực hiện Final Confirmation đối với từng Ring Item.
- Manager Approval và Customer Final Confirmation tồn tại như hai bằng chứng độc lập.
- Payment 2 đã được xử lý thành công theo Final Order Total và payment credit hiện có; trong trường hợp chuẩn không có re-price, milestone này tương đương 40% Order Total.
- Tổng net payment Customer đã thanh toán đến cuối MF-03 đạt 70% Final Order Total.
- Production Design dùng để sản xuất đã được LOCKED, không được mở khóa để chỉnh sửa rồi khóa lại.
- Phạm vi LOCKED bao gồm Ring Template, material, size, Gemstone option vật lý, package/source dùng cho sản xuất, Engraving Surface, placement và Production Package.
- Baseline Memory Design/Digital Memory content vẫn được quản lý độc lập và không bị Production Lock, miễn thay đổi không ảnh hưởng sản xuất.
- Production Package đã được phát hành đúng theo phiên bản LOCKED.
- Work Order hợp lệ đã sẵn sàng cho giai đoạn sản xuất.
- Tất cả Ring Item cần sản xuất đã đạt READY_FOR_PRODUCTION.
- Order đủ điều kiện chuyển sang MF-04 — Sản xuất, hoàn thiện và QC.
- MF-03 chưa thực hiện sản xuất vật lý, QC cuối, Payment 3, Delivery/Handover hoặc kích hoạt Memory cho người nhận.

---

---

## MF04

# 📌 MF-04 — Sản xuất, Hoàn thiện và Kiểm soát Chất lượng

### A. Mục tiêu luồng nghiệp vụ

MF-04 bắt đầu khi Ring Item đã hoàn tất MF-03 và đạt trạng thái **READY_FOR_PRODUCTION** — nghĩa là thiết kế đã được Customer xác nhận cuối cùng, Manager phê duyệt, giá và Payment 2 đã hoàn tất theo chính sách, đồng thời phiên bản dùng để sản xuất đã được khóa.

Mục tiêu của MF-04 là bảo đảm mỗi Ring Item được sản xuất đúng phiên bản đã được phê duyệt, sử dụng đúng vật tư, đúng quy trình chế tác và phải vượt qua kiểm tra chất lượng độc lập trước khi được phép chuyển sang giai đoạn bàn giao.

MF-04 phải đạt được các kết quả kinh doanh chính sau:

- Sản xuất từng Ring Item theo đúng **Production Package** — bộ thông tin sản xuất chính thức đã được khóa từ MF-03.
- Quản lý và cấp phát đúng vật tư cho từng Ring Item.
- Phân công đúng nhân sự, thiết bị và lịch sản xuất.
- Không cho phép sản xuất từ phiên bản thiết kế chưa được duyệt hoặc đã lỗi thời.
- Ghi nhận đầy đủ quá trình chế tác, hao hụt và các thay đổi vật lý được phép.
- Thực hiện **QC — Quality Control**, tức kiểm tra chất lượng độc lập trước khi sản phẩm được phép bàn giao.
- Xử lý minh bạch các trường hợp phải sửa lại, làm lại hoặc loại bỏ sản phẩm.
- Chỉ đưa Ring Item sang trạng thái sẵn sàng bàn giao khi QC đạt yêu cầu.

**Các Actor tham gia trực tiếp trong MF-04:**

- **Manager:** lập kế hoạch sản xuất, quản lý nhập kho và điều chỉnh tồn kho, phân công Work Order, theo dõi tiến độ, thực hiện QC cuối cùng và quyết định `REWORK`, `REMAKE` hoặc `SCRAP` khi cần.
- **Jeweler:** thợ kim hoàn, chịu trách nhiệm chuẩn bị phôi nhẫn, mount/set Gemstone nếu Ring Template có đá, vận hành Laser System cho công đoạn khắc personalization trên bề mặt nhẫn, hoàn thiện kim hoàn và cập nhật tiến độ theo Work Order.
- **Customer:** chỉ theo dõi trạng thái sản xuất đã được công bố; không trực tiếp thay đổi trạng thái sản xuất hoặc QC.
- **Laser System:** external technical system nhận Production Package/Job Command từ Memora và trả trạng thái thực thi; đây không phải human actor.

---


### B. Điều kiện kích hoạt (Pre-conditions)

MF-04 chỉ được bắt đầu đối với một Ring Item khi tất cả điều kiện sau được đáp ứng:

- Ring Item đã hoàn tất MF-03 và đạt READY_FOR_PRODUCTION.
- Manager đã phê duyệt phiên bản thiết kế cuối cùng.
- Customer đã thực hiện Final Confirmation đối với phiên bản đó.
- Final Quote của Order còn hiệu lực.
- Payment 1 và Payment 2 đã hoàn tất theo chính sách, tương đương 70% Order Total.
- Phiên bản Personalization Design dùng để sản xuất đã ở trạng thái **LOCKED** — nghĩa là đã khóa và không còn được phép sửa trực tiếp.
- Production Package của Ring Item đã được phát hành.
- **Work Order** — yêu cầu sản xuất chính thức cho Ring Item — đã tồn tại và dẫn chiếu đúng phiên bản đã khóa.
- Ring Item không có yêu cầu thay đổi thiết kế, package, material hoặc size đang chờ xử lý.

---

### C. Các Chính sách & Quy tắc vận hành (Core Business Policies)

- **Chính sách sản xuất theo từng Ring Item:** Mỗi Ring Item phải được quản lý như một đơn vị sản xuất riêng. Nếu Order có hai Ring Item, mỗi item phải có Work Order, tiến độ sản xuất và kết quả QC riêng. Việc một Ring Item hoàn tất không tự động làm Ring Item còn lại hoàn tất.

- **Chính sách Engraving Surface cố định theo phôi:** Mỗi Ring Template/phôi nhẫn đã định nghĩa sẵn **Engraving Surface** được phép khắc laser. MF-04 chỉ được khắc personalization trên đúng surfaceId và boundary đã được khóa trong Production Package. Jeweler không được tự chuyển nội dung sang bề mặt khác, nới vùng khắc hoặc thay đổi placement chỉ để thuận tiện vận hành.

- **Chính sách khắc personalization:** Fingerprint hoặc Soundwave personalization trên bề mặt nhẫn phải do **Laser System** thực hiện theo đúng Production Package đã khóa; **Jeweler** là người vận hành Laser System cho Work Order được phân công. Máy laser không được tự suy diễn hoặc tự chọn lại vị trí khắc.

- **Chính sách Gemstone:** Nếu Ring Template có Gemstone, Manager phải cấp phát đúng Gemstone theo Work Order và **Jeweler** chịu trách nhiệm mount/set Gemstone vào phôi nhẫn theo cấu hình đã khóa, sau đó thực hiện các bước cố định, hoàn thiện và đánh bóng cần thiết. **Phạm vi hiện tại không có personalization engraving trên Gemstone.**

- **Chính sách trách nhiệm vận hành laser của Jeweler:** Jeweler chỉ được vận hành Laser System đối với Work Order đã được phân công, phải sử dụng đúng Production Package, đúng Ring Template và đúng Engraving Surface đã khóa. Jeweler không có quyền tự thay đổi personalization content, surfaceId, placement/scale/rotation hoặc bất kỳ thông số thiết kế đã khóa nào ngoài phạm vi vận hành máy được cho phép. Trạng thái thực thi của Laser System và trạng thái công việc do Jeweler cập nhật phải được lưu để truy vết.

- **Chính sách trách nhiệm QC của Manager:** Manager là người thực hiện QC cuối cùng cho Ring Item. Manager phải kiểm tra sản phẩm dựa trên tiêu chuẩn chất lượng của Memora và đưa ra `QC PASS` hoặc `QC FAIL`. Jeweler là người trực tiếp sản xuất nên không được tự xác nhận QC cuối cho Ring Item mình đã thực hiện. Cách phân quyền này giữ nguyên nguyên tắc maker-checker giữa người sản xuất và người kiểm tra.

- **Chính sách chỉ sản xuất từ phiên bản đã khóa:** Bộ phận sản xuất chỉ được sử dụng Production Package thuộc phiên bản LOCKED đã được duyệt ở MF-03. Không được sử dụng bản nháp, bản cũ hoặc phiên bản đang chỉnh sửa làm căn cứ sản xuất.

- **Chính sách bảo đảm đúng phiên bản sản xuất:** Trước khi bắt đầu gia công hoặc khắc, Memora phải kiểm tra rằng Work Order, Ring Item và Production Package đang sử dụng thuộc cùng một phiên bản đã được duyệt. Nếu có bất kỳ dấu hiệu không khớp, sản xuất phải dừng cho đến khi được xác minh.

- **Chính sách quản lý vật tư:** Manager chịu trách nhiệm ghi nhận nhập kho, điều chỉnh tồn kho và xác nhận khả dụng vật tư. Ring Blank được quản lý theo Ring Template + material + **standard stocked size**. Nếu target size của Order là size lẻ/non-standard nhưng template cho phép resize, Work Order phải chỉ rõ phôi size gốc, target size và yêu cầu resize. Gemstone được quản lý theo hai kiểu: **batch/lot Gemstone** và **certified Gemstone** được track từng viên kèm certificate/reference. Một vật tư đã reserve cho Work Order không được đồng thời cam kết cho Work Order khác nếu gây thiếu hàng.

- **Chính sách thiếu vật tư:** Nếu đúng Ring Blank, material, size hoặc Gemstone đã khóa chưa sẵn sàng, Ring Item chuyển sang **MATERIAL_PENDING** và chờ đúng vật tư. MF-04 không được thay bằng một phôi, vật liệu, size hoặc Gemstone khác để giữ tiến độ vì Production Design đã LOCKED.

- **Chính sách không thay đổi cấu hình vật lý sau Production Lock:** Material, size, Ring Template, Gemstone option, package, personalization source, Engraving Surface và placement đã khóa không được chỉnh trong MF-04. Nếu một yếu tố vật lý buộc phải thay đổi, Work Order/Production Package hiện tại phải dừng hoặc bị void theo policy; phiên bản LOCKED cũ vẫn giữ nguyên cho audit và yêu cầu mới phải đi qua controlled change hoặc design/Order cycle mới. Không có thao tác unlock rồi sửa lại cùng phiên bản.

- **Chính sách lập kế hoạch sản xuất:** Manager chịu trách nhiệm lập kế hoạch sản xuất và phải xác định rõ Work Order, Ring Blank/Gemstone được cấp phát, Jeweler phụ trách, công đoạn mount/set Gemstone nếu có, Laser System được sử dụng, Engraving Surface đã khóa, thời điểm thực hiện và tiêu chuẩn QC áp dụng.

- **Chính sách điều kiện máy laser trước khi khắc bề mặt nhẫn:** Trước khi thực hiện công đoạn khắc trên bề mặt kim loại của nhẫn, máy laser và cấu hình vận hành phải phù hợp với Ring Item và Production Package. Nếu máy không đáp ứng điều kiện cần thiết hoặc chưa được xác nhận sẵn sàng, công đoạn laser không được phép bắt đầu.

- **Chính sách chống thực hiện lặp thao tác sản xuất:** Một thao tác sản xuất có nguy cơ làm thay đổi vĩnh viễn sản phẩm, đặc biệt là khắc laser, không được tự động thực hiện lại chỉ vì hệ thống chưa nhận được phản hồi. Memora phải xác minh trạng thái vật lý của sản phẩm trước khi quyết định thử lại để tránh khắc hoặc gia công hai lần.

- **Chính sách công đoạn của Jeweler:** Jeweler chịu trách nhiệm chuẩn bị Ring Blank; nếu Work Order dùng target size non-standard thì chỉ được nong/bóp/resize trong phạm vi template/policy cho phép và phải ghi **resize adjustment note/evidence** gồm size gốc, target size và kết quả kiểm tra. Jeweler mount/set đúng Gemstone được cấp phát, ghi identity/certificate reference khi là certified Gemstone, vận hành Laser System chỉ trên Engraving Surface đã khóa, sau đó finishing/polishing. Jeweler không được tự ý đổi content, surface, placement hoặc physical configuration đã khóa.

- **Chính sách giới hạn thay đổi trong sản xuất:** MF-04 chỉ cho phép các điều chỉnh kỹ thuật phục vụ lắp ráp/hoàn thiện nằm trong manufacturing tolerance và không làm thay đổi Production Design đã khóa. Mọi yêu cầu thay đổi Ring Template, material, size, Gemstone option, personalization source/content, Engraving Surface hoặc placement đều không được thực hiện trên Work Order hiện tại. Digital Memory/Memory Card content là dữ liệu số độc lập và có thể được quản lý ở flow phù hợp mà không làm thay đổi Production Package.

- **Chính sách QC bắt buộc:** Mọi Ring Item sau sản xuất phải trải qua QC trước khi được phép chuyển sang bàn giao. Không tồn tại đường nghiệp vụ bỏ qua QC.

- **Chính sách QC độc lập:** **Manager** là người thực hiện và ký xác nhận QC cuối cùng. Jeweler đã trực tiếp thực hiện Ring Item không được tự QC cuối cho chính sản phẩm đó. Quy tắc này bảo đảm nguyên tắc **maker-checker** — người thực hiện và người kiểm tra phải độc lập ở bước xác nhận chất lượng cuối.

- **Chính sách phạm vi QC:** Manager phải đánh giá tối thiểu các yếu tố liên quan đến:
  - Đúng Ring Template/Ring Blank, material và size đã khóa.
  - Ngoại quan của sản phẩm.
  - Nội dung personalization do Laser System thực hiện.
  - Personalization nằm đúng Engraving Surface, đúng placement và không vượt boundary/vùng cấm của template.
  - Nếu Ring Template có Gemstone: đúng Gemstone option, đúng vị trí mount/set, độ chắc chắn và chất lượng gemstone setting.
  - Khả năng đọc hoặc nhận biết của phần cá nhân hóa.
  - Mức sai lệch cho phép so với Production Package đã duyệt.
  - Bằng chứng cần thiết để chứng minh kết quả kiểm tra.

- **Chính sách QC PASS:** **QC PASS** nghĩa là Ring Item đã vượt qua kiểm tra chất lượng theo tiêu chuẩn Memora. Chỉ Ring Item đạt QC PASS mới được chuyển sang **READY_FOR_HANDOVER** — sẵn sàng cho thanh toán cuối và bàn giao ở MF-05.

- **Chính sách QC Fail:** Nếu Ring Item không đạt QC, sản phẩm không được chuyển sang bàn giao. Kết quả kiểm tra phải nêu rõ loại lỗi, mức độ ảnh hưởng và hướng xử lý.

- **Chính sách Rework:** **REWORK** là trường hợp sản phẩm có thể sửa hoặc hoàn thiện lại mà không cần thay thế toàn bộ Ring Item. Khi quyết định Rework, Memora phải tạo yêu cầu sửa chữa rõ ràng và sau khi sửa xong, Ring Item bắt buộc phải trải qua QC lại. Không được coi sản phẩm đã đạt chỉ vì lỗi đã được sửa.

- **Chính sách Remake:** **REMAKE** là trường hợp sản phẩm vật lý hiện tại không thể khắc phục đạt yêu cầu và phải sản xuất lại. Quyết định Remake bắt buộc do **Manager** phê duyệt theo phạm vi thẩm quyền; Jeweler không được tự tạo lệnh làm lại toàn bộ sản phẩm.

- **Chính sách Remake Lineage và Production Attempt:** Remake **không tạo thêm một Ring Item thương mại mới trong Order**. Ring Item gốc vẫn là line item mà Customer đã mua. Khi Remake được duyệt, Memora phải tạo một **Production Attempt** mới và một **Work Order** mới cho cùng Ring Item, đồng thời liên kết attempt mới với attempt/Ring Item bị lỗi, QC result, defect reason và quyết định Remake. Cách này giữ đầy đủ Data Lineage nhưng không làm sai số lượng sản phẩm, Invoice hoặc payment của Customer.

- **Chính sách kế thừa trạng thái thương mại khi Remake nội bộ:** Nếu Remake phát sinh trong MF-04 do lỗi sản xuất hoặc QC trước bàn giao, Production Attempt mới phải kế thừa nghĩa vụ thương mại của Ring Item gốc. Customer **không bị tạo thêm Payment, Invoice, Service Quote hoặc doanh thu mới** chỉ vì Memora phải làm lại. Các khoản Payment 1 và Payment 2 đã ghi nhận vẫn thuộc Order hiện tại; Payment 3 vẫn chỉ phát sinh theo milestone MF-05 sau khi một Production Attempt hợp lệ đạt QC PASS.

- **Chính sách Internal Production Cost:** Vật tư, nhân công, thời gian laser, Gemstone, finishing và các chi phí phát sinh do Rework/Remake nội bộ phải được ghi nhận là **Internal Production Cost** của Memora, không được cộng trực tiếp thành khoản Customer phải trả nếu lỗi không phát sinh từ yêu cầu thay đổi hợp lệ của Customer.

- **Chính sách Scrap và Inventory Write-off:** **SCRAP** là quyết định loại bỏ production unit/attempt lỗi khỏi khả năng tiếp tục sử dụng hoặc bàn giao. Khi Manager phê duyệt Scrap, hệ thống phải ghi nhận lý do, bằng chứng, vật tư thực tế bị loại bỏ và thực hiện **Inventory Write-off/Deduction** phù hợp. Vật tư cấp cho Production Attempt thay thế phải được xuất kho như một lần cấp phát mới và gắn với cùng Ring Item/Remake lineage.

- **Chính sách Manager đối với lỗi sản xuất:** Khi QC phát hiện lỗi, Manager quyết định hướng xử lý phù hợp gồm Rework, Remake hoặc Scrap theo phạm vi policy. Jeweler không được tự quyết định bỏ sản phẩm hoặc làm lại toàn bộ Ring Item khi chưa có quyết định của Manager.

- **Chính sách theo dõi tiến độ Customer:** Customer chỉ được xem trạng thái sản xuất đã được Memora công bố. Customer không trực tiếp thay đổi trạng thái sản xuất, QC, Rework, Remake hoặc Scrap.

- **Chính sách Order có hai Ring Item hoàn thành lệch nhau:** Nếu hai Ring Item trong cùng Order hoàn tất ở các thời điểm khác nhau, Order có thể ở trạng thái **PARTIALLY_READY** — một phần Order đã sẵn sàng — nếu chính sách fulfillment của Memora cho phép. Việc một item sẵn sàng không làm thay đổi yêu cầu QC đối với item còn lại.

- **Chính sách cancellation khi Production đã bắt đầu:** Khi Ring Item đã thực sự bước vào sản xuất vật lý, Cancellation Fee của Order được áp dụng ở mức **70% Order Total** theo chính sách đã chốt. Khoản này tương ứng với tổng Payment 1 và Payment 2 đã thanh toán.

- **Chính sách cancellation sau Production Complete / QC PASS:** Khi sản phẩm đã hoàn tất sản xuất và đạt QC PASS, Cancellation Fee được áp dụng ở mức **100% Order Total**. Customer không được hoàn tiền do hủy Order ở giai đoạn này.

- **Chính sách Payment 3:** MF-04 không thu Payment 3. Khoản **30% Order Total còn lại** chỉ được xử lý ở flow bàn giao sau khi sản phẩm hoàn tất và đạt điều kiện theo MF-05.

---

### D. Quy tắc xử lý rủi ro & Ngoại lệ (Exception Handling)

- **Rủi ro thiếu vật tư:** Nếu vật tư đúng material, size hoặc loại nhẫn chưa có, Ring Item phải được giữ ở MATERIAL_PENDING. Memora không được tự thay vật liệu khác để giữ tiến độ nếu thay đổi đó ảnh hưởng đến thiết kế, giá hoặc cam kết với Customer.

- **Rủi ro Work Order không khớp phiên bản LOCKED:** Nếu Work Order hoặc Production Package không khớp với phiên bản đã được duyệt, quá trình sản xuất phải dừng. Không được dùng ghi chú nội bộ để bỏ qua sai lệch này.

- **Rủi ro sai Engraving Surface hoặc sai Gemstone:** Nếu job laser nhắm sai surfaceId/placement, hoặc Gemstone được cấp phát không khớp option đã khóa, công đoạn phải dừng trước khi tạo thay đổi không thể đảo ngược. Memora phải đối chiếu lại Production Package và Work Order; không được tự sửa Production Design để khớp với vật tư hoặc thiết bị đang có.

- **Rủi ro thiết bị không phù hợp:** Nếu thiết bị, cấu hình vận hành hoặc tình trạng hiệu chuẩn không phù hợp với Work Order, Ring Item không được sản xuất cho đến khi sử dụng được điều kiện phù hợp.

- **Rủi ro mất phản hồi trong quá trình sản xuất:** Nếu Memora không thể xác định một thao tác sản xuất đã thực hiện thành công hay chưa, Ring Item phải chuyển sang trạng thái **PRODUCTION_INDETERMINATE** — trạng thái chưa xác định kết quả sản xuất. Sản phẩm phải được kiểm tra thực tế trước khi bất kỳ thao tác nào được thực hiện lại.

- **Rủi ro khắc laser thất bại giữa chừng:** Nếu quá trình laser dừng hoặc lỗi giữa thao tác, Jeweler phải dừng thao tác, ghi nhận trạng thái thực tế và chuyển Ring Item sang đánh giá. Manager thực hiện kiểm tra cần thiết để quyết định Rework hoặc Remake; không được tự chạy lại toàn bộ thao tác khi chưa xác định tình trạng sản phẩm.

- **Rủi ro QC phát hiện lỗi có thể sửa:** Nếu lỗi có thể khắc phục, Ring Item chuyển sang Rework. Sau khi hoàn thiện lại, QC phải được thực hiện lại từ đầu đối với các tiêu chí bị ảnh hưởng.

- **Rủi ro QC phát hiện lỗi không thể sửa:** Nếu sản phẩm không thể đạt tiêu chuẩn bằng Rework, Manager phải quyết định Remake hoặc Scrap. Ring Item không được đưa vào READY_FOR_HANDOVER.

- **Rủi ro Remake bị ghi nhận thành đơn hàng mới:** Nếu hệ thống chuẩn bị tạo một Ring Item thương mại, Invoice hoặc payment obligation mới chỉ vì QC yêu cầu Remake nội bộ, thao tác phải bị chặn. Remake trong MF-04 chỉ được tạo Production Attempt/Work Order thay thế gắn với Ring Item gốc và được hạch toán như chi phí nội bộ.

- **Rủi ro phát hiện thiết kế LOCKED không thể sản xuất:** Nếu MF-04 phát hiện Production Design đã khóa không thể sản xuất đúng như đã duyệt, sản xuất phải dừng và Manager mở xử lý ngoại lệ. Phiên bản LOCKED không được mở khóa hoặc chỉnh để phù hợp với máy. Resolution có thể là chờ điều kiện phù hợp, void Work Order/Production Package và chạy controlled change/new design cycle, hoặc cancellation/remake theo policy; lịch sử phiên bản cũ phải được giữ nguyên.

- **Rủi ro Customer yêu cầu thay đổi khi Production Design đã LOCKED:** Customer không được đổi cấu hình vật lý hoặc personalization của Work Order hiện tại. Memora phải giữ nguyên phiên bản LOCKED và xử lý yêu cầu theo cancellation/controlled change/new Order hoặc after-sales policy phù hợp. Customer vẫn có thể chỉnh Digital Memory content hoặc dữ liệu fulfillment còn trong cut-off vì các dữ liệu này không thay đổi sản phẩm vật lý.

- **Rủi ro một Ring Item trong Order bị lỗi nhưng item còn lại đạt:** Ring Item đạt QC không được mất trạng thái chỉ vì item còn lại phải Rework hoặc Remake. Mỗi item được xử lý độc lập, trong khi trạng thái Order tổng thể phản ánh tiến độ của cả hai.

- **Rủi ro ghi nhận sự kiện sản xuất trùng hoặc cũ:** Nếu cùng một kết quả sản xuất được gửi nhiều lần hoặc thông tin cũ xuất hiện sau thông tin mới hơn, Memora không được ghi nhận thành nhiều lần sản xuất hoặc làm trạng thái Ring Item quay lùi.

- **Rủi ro người sản xuất tự duyệt QC:** Nếu Jeweler cố xác nhận QC cuối cho Ring Item mình trực tiếp thực hiện, Memora phải từ chối. QC cuối phải do Manager thực hiện và ghi nhận.

---

### E. Điều kiện hoàn thành (Post-conditions)

MF-04 được xem là hoàn thành thành công đối với một Ring Item khi:

- Ring Item đã được sản xuất từ đúng Production Package và phiên bản LOCKED của MF-03.
- Work Order tương ứng đã được thực hiện và có lịch sử vận hành cần thiết.
- Vật tư đã sử dụng có thể truy vết về material, size và batch phù hợp.
- Personalization đã được Laser System khắc đúng Engraving Surface và placement trong Production Package.
- Nếu Ring Template có Gemstone, Jeweler đã mount/set đúng Gemstone theo Work Order và kết quả setting đã được QC.
- Quá trình chế tác và hoàn thiện đã hoàn tất.
- Mọi Rework phát sinh đã được xử lý và QC lại.
- Nếu có Remake, Production Attempt/Work Order thay thế đã được liên kết đầy đủ với Ring Item và attempt lỗi ban đầu; không tạo thêm Ring Item thương mại cho Customer.
- Nếu có Scrap/Remake, inventory write-off, material issue và Internal Production Cost liên quan đã được ghi nhận phù hợp.
- Không phát sinh Payment/Invoice/Service Quote mới cho Customer chỉ vì lỗi sản xuất nội bộ trong MF-04.
- Không còn lỗi sản xuất chưa có quyết định xử lý.
- Ring Item đã đạt QC PASS.
- Ring Item chuyển sang READY_FOR_HANDOVER.
- Nếu Order có hai Ring Item, trạng thái Order phản ánh đúng việc cả hai đã sẵn sàng hay chỉ một phần đã sẵn sàng theo policy.
- Sản phẩm sẵn sàng chuyển sang MF-05 để thực hiện Payment 3, bàn giao, hóa đơn, bảo hành và Digital Memory theo phạm vi của flow tiếp theo.
- MF-04 chưa thu Payment 3, chưa bàn giao sản phẩm, chưa phát hành hoàn tất Order và chưa kích hoạt Memory cho người nhận.

---

---

## MF05

# 📌 MF-05 — Thanh toán cuối, Bàn giao, Hóa đơn, Bảo hành và Digital Memory

### A. Mục tiêu luồng nghiệp vụ

MF-05 bắt đầu khi Ring Item đã hoàn tất sản xuất và QC trong MF-04, đạt trạng thái **READY_FOR_HANDOVER** — sẵn sàng để thanh toán phần còn lại và bàn giao cho người nhận.

Mục tiêu của MF-05 là hoàn tất nghĩa vụ thương mại của Order và chuyển sản phẩm từ Memora sang người nhận một cách có kiểm soát, đồng thời kích hoạt quyền lợi sau bàn giao và trải nghiệm Digital Memory tương ứng với từng Ring Item.

MF-05 phải bảo đảm:

- Customer hoàn tất **Payment 3 — 30% Order Total** còn lại trước khi bàn giao theo chính sách thanh toán.
- Đúng Ring Item được giao cho đúng người nhận.
- Việc Pickup tại cửa hàng hoặc Delivery đều có bằng chứng bàn giao.
- Hóa đơn được phát hành dựa trên số tiền thực tế và sản phẩm thực tế đã bàn giao.
- Warranty — bảo hành — được kích hoạt đúng mốc cho từng Ring Item.
- Mỗi Ring Item có **Experience Binding** riêng — liên kết giữa sản phẩm vật lý và trải nghiệm Digital Memory tương ứng.
- Memory chỉ được kích hoạt cho Ring Item đã đáp ứng điều kiện bàn giao.
- Order chỉ được xem là hoàn tất khi tất cả Ring Item đã được bàn giao hoặc có phương án xử lý hợp lệ.

**Các Actor tham gia trực tiếp trong MF-05:**

- **Customer:** bao gồm Order Owner và Customer account được cấp quyền phù hợp; Order Owner hoàn tất thanh toán cuối, xác nhận phương thức nhận hàng, theo dõi bàn giao và quản lý quyền truy cập Digital Memory.
- **Store Staff:** xác minh người nhận và thực hiện bàn giao tại cửa hàng.
- **Delivery Staff / Carrier:** vận chuyển và giao Ring Item theo thông tin giao hàng đã được xác nhận.
- **Manager:** chỉ tham gia khi phát sinh ngoại lệ cần xử lý theo chính sách, không thực hiện bàn giao thông thường.
- **Recipient** trong MF-05 là thông tin về người được chỉ định nhận Ring Item, không phải một system role độc lập. Nếu Recipient cần truy cập Digital Memory, Order Owner cấp quyền cho Customer account tương ứng.
- Các chức năng hỗ trợ nghiệp vụ gồm Payment, Invoice, Warranty, Notification và Digital Experience.

---

### B. Điều kiện kích hoạt (Pre-conditions)

MF-05 chỉ được bắt đầu đối với Ring Item khi:

- Ring Item đã hoàn tất MF-04.
- Ring Item đã đạt `QC PASS`.
- Ring Item đang ở trạng thái READY_FOR_HANDOVER.
- Không còn Rework, Remake hoặc lỗi QC chưa xử lý.
- Production Package và lịch sử sản xuất của Ring Item đã được xác nhận hoàn tất.
- Payment 1 và Payment 2 đã được thanh toán, tương đương **70% Order Total**.
- Production Design của Ring Item đã LOCKED từ MF-03 và không được thay đổi trong MF-05.
- Số tiền còn phải thanh toán của Order đã được xác định chính xác.
- Thông tin người nhận và phương thức bàn giao đã được xác định:
  - Pickup tại cửa hàng; hoặc
  - Delivery đến địa chỉ đã xác nhận.
- Baseline Memory Design tương ứng với Ring Item đã tồn tại từ các flow trước nhưng chưa được kích hoạt cho account được cấp quyền. Memory Design là dữ liệu số độc lập với Production Design và có thể tiếp tục được Order Owner cập nhật theo Memory policy.

---

### C. Các Chính sách & Quy tắc vận hành (Core Business Policies)

- **Chính sách Payment 3 — 30%:** Payment 3 bằng **30% Order Total** và là khoản thanh toán cuối cùng. Sau khi Payment 3 hoàn tất, tổng số tiền Customer đã thanh toán đạt **100% Order Total**.

- **Chính sách xác định số dư cuối:** Trước khi tạo yêu cầu Payment 3, Memora phải đối chiếu toàn bộ các khoản đã thanh toán, hoàn tiền hoặc điều chỉnh hợp lệ để xác định đúng số tiền còn lại. Customer không được yêu cầu thanh toán lại phần đã được ghi nhận thành công.

- **Chính sách thanh toán trước bàn giao:** Ring Item không được bàn giao cho Customer/Recipient khi Payment 3 bắt buộc vẫn chưa hoàn tất, trừ khi có một chính sách thanh toán khác được Memora phê duyệt rõ ràng cho trường hợp đặc biệt.

- **Chính sách thanh toán thành công:** Payment chỉ được xem là hoàn tất khi Memora đã xác nhận giao dịch hợp lệ. Việc Customer nhìn thấy màn hình “đã gửi thanh toán” nhưng Memora chưa xác nhận không đủ để cho phép bàn giao.

- **Chính sách bàn giao theo từng Ring Item:** Việc thanh toán, bằng chứng giao hàng, bảo hành và kích hoạt Memory phải được đánh giá theo từng Ring Item và milestone tương ứng. Một Ring Item đã được giao không tự động làm Ring Item còn lại được xem là đã giao.

- **Chính sách Pickup tại cửa hàng:** Khi Customer hoặc Recipient nhận sản phẩm tại cửa hàng, Store Staff phải xác minh đúng người nhận trước khi bàn giao. Việc xác minh có thể sử dụng thông tin Order và OTP hoặc phương thức xác minh được Memora quy định.

- **Chính sách Delivery:** Nếu Ring Item được giao qua Delivery Staff/Carrier, Memora phải tạo thông tin giao hàng và tracking tương ứng với Ring Item. Delivery Staff/Carrier chỉ được truy cập các thông tin cần thiết để hoàn thành giao hàng và không được truy cập nội dung personalization hoặc Memory.

- **Chính sách phạm vi trách nhiệm của Delivery Staff:** Delivery Staff chỉ chịu trách nhiệm vận chuyển và bàn giao Ring Item. Delivery Staff không có quyền xác nhận Payment, thay đổi trạng thái QC, kích hoạt Warranty, chỉnh sửa Order, xem Personalization hoặc truy cập Digital Memory.

- **Chính sách xác minh người nhận khi Delivery:** Đối với giao hàng tận nơi, Memora áp dụng OTP như một bước xác minh người nhận trước khi bàn giao. Delivery Staff chỉ được hoàn tất giao hàng khi người nhận cung cấp OTP hợp lệ theo Delivery Policy. OTP giao hàng không cấp quyền truy cập Digital Memory.

- **Chính sách giao hàng thất bại:** Nếu OTP không hợp lệ, người nhận không có mặt, từ chối nhận, thông tin không khớp hoặc sản phẩm có dấu hiệu hư hỏng, Delivery Staff không được đánh dấu Ring Item là `HANDED_OVER`. Ring Item phải được hẹn giao lại, hoàn hàng hoặc mở incident theo trường hợp.

- **Chính sách giới hạn dữ liệu của Delivery Staff:** Delivery Staff chỉ được xem thông tin tối thiểu cần thiết cho giao hàng như người nhận, địa chỉ, liên hệ, shipment và Ring Item cần giao. Delivery Staff không được xem Fingerprint Source, Soundwave Source, Memory Content, PIN hoặc dữ liệu cá nhân hóa khác.

- **Chính sách Proof of Delivery:** Mỗi lần bàn giao phải có **Proof of Delivery** — bằng chứng bàn giao — ghi nhận tối thiểu thời điểm giao, người nhận, Ring Item được giao, tình trạng sản phẩm tại thời điểm bàn giao và kết quả xác minh người nhận. Proof of Delivery hợp lệ là điều kiện để Ring Item chuyển sang `HANDED_OVER`.

- **Chính sách bàn giao một phần:** Nếu Order có hai Ring Item nhưng chỉ một item sẵn sàng hoặc được giao trước, Memora phải ghi nhận trạng thái bàn giao theo từng item. Order có thể ở trạng thái bàn giao một phần và chưa được `COMPLETED`.

- **Chính sách Invoice:** Invoice — hóa đơn — phải phản ánh đúng giao dịch tài chính và các Ring Item thực tế được bàn giao. Hóa đơn đã phát hành không được sửa trực tiếp; mọi điều chỉnh sau đó phải được thực hiện bằng chứng từ điều chỉnh, hoàn hoặc bù phù hợp.

- **Chính sách dữ liệu được chỉnh sau Production Lock:** Sau khi Production Design đã LOCKED, Customer không được thay đổi Ring Template, material, size, Gemstone option, personalization package/source, Engraving Surface hoặc placement của sản phẩm. Các dữ liệu không ảnh hưởng sản xuất vẫn có thể được cập nhật theo cut-off tương ứng:
  - Digital Memory/Memory Card content như tên Memory, lời nhắn, hình ảnh và media được hỗ trợ.
  - Thông tin liên hệ, pickup/delivery hoặc recipient information trước khi fulfillment/shipment đã bị khóa theo policy.
  - Quyền truy cập Memory có thể được Order Owner cấp hoặc thu hồi theo policy.

  Việc chỉnh Memory không được dùng để thay thế personalization source, waveform/fingerprint target hoặc binding kỹ thuật đã gắn với sản phẩm vật lý.

- **Chính sách versioning nội dung Memory:** Thay đổi Digital Memory sau Production Lock phải được lưu theo cơ chế version/audit phù hợp. Memory activation không được làm thay đổi Production Package; ngược lại, cập nhật nội dung số không được làm Ring Item quay lại production.

- **Chính sách Warranty:** Warranty — bảo hành — được kích hoạt theo từng Ring Item tại milestone do chính sách bảo hành quy định. Một Ring Item chưa được bàn giao không được tự động bắt đầu bảo hành chỉ vì Ring Item còn lại đã giao.

- **Chính sách Experience Binding:** Mỗi Ring Item phải có một **Experience Binding** riêng, tức liên kết riêng giữa sản phẩm vật lý và trải nghiệm Digital Memory. Hai Ring Item không được dùng chung một binding ngay cả khi sử dụng chung source hoặc chung Memory Space.

- **Chính sách Memory Activation Gate:** Digital Memory không được tự động kích hoạt chỉ vì Order đã thanh toán đủ. Memory của một Ring Item chỉ được phép kích hoạt khi chính Ring Item đó đã được bàn giao hợp lệ và đạt `HANDED_OVER`.

- **Chính sách Activation Pending:** Trước khi bàn giao thành công, Memory Card của Ring Item ở trạng thái **ACTIVATION_PENDING** — nội dung đã sẵn sàng nhưng chưa mở quyền sử dụng cho người nhận.

- **Chính sách cấp quyền Memory cho người nhận:** Sau khi Ring Item được bàn giao, Order Owner có thể cấp quyền truy cập Digital Memory cho Customer account của người nhận. Account được cấp quyền phải được xác thực bằng cơ chế của Memora trước khi truy cập. OTP giao hàng chỉ phục vụ xác minh bàn giao và không tự động tạo quyền truy cập Memory.

- **Chính sách quyền của Order Owner:** Order Owner giữ quyền owner-level đối với Digital Memory của Order và tiếp tục được xem, quản lý nội dung cũng như cấp hoặc thu hồi quyền truy cập cho account khác theo policy. Việc cấp quyền cho người nhận không làm Order Owner mất quyền truy cập.

- **Chính sách thiết lập PIN theo Memory Card:** Mỗi Ring Item/Memory Card có **PIN riêng**, không dùng chung một PIN cho toàn Order. PIN chỉ được thiết lập sau khi Ring Item đã `HANDED_OVER` và card đủ điều kiện activation. **Order Owner** là người đặt PIN khi activate card. Store Staff, Delivery Staff và account được share không được tự đặt PIN thay Owner.

- **Chính sách chuyển sang ACTIVE:** Experience Binding của Ring Item chỉ chuyển sang **ACTIVE** sau khi Ring Item đã `HANDED_OVER` và các điều kiện activation bắt buộc đã hoàn tất. Quyền truy cập của account được chia sẻ được đánh giá riêng với quyền owner-level của Order Owner.

- **Chính sách kích hoạt theo từng Ring Item:** Nếu Order có hai Ring Item và chỉ một item được bàn giao trước, chỉ Memory Card của item đó được phép chuyển ACTIVE. Memory Card của item còn lại tiếp tục ACTIVATION_PENDING.

- **Chính sách activation với Shared Memory:** Nếu hai Ring Item cùng trỏ đến một Shared Memory Space, mỗi Ring Item vẫn có Experience Binding và trạng thái Activation riêng. Kích hoạt một binding không tự động kích hoạt binding còn lại.

- **Chính sách activation với Reciprocal Gift:** Với Reciprocal Gift, `HANDED_OVER` là điều kiện cần nhưng chưa chắc là điều kiện đủ để mở nội dung. Memory chỉ được mở khi thỏa **unlock policy** đã xác định trước. Nếu policy yêu cầu cả hai Ring Item cùng được bàn giao, item giao trước vẫn giữ nội dung sealed cho đến khi đủ điều kiện.

- **Chính sách kích hoạt Digital Memory:** Memory của Ring Item chỉ được chuyển sang trạng thái có thể sử dụng bởi người nhận khi Ring Item đó đã đáp ứng điều kiện activation theo chính sách bàn giao. Một item được giao trước không tự động kích hoạt Memory của item còn lại.

- **Chính sách Memory Card:** Mỗi Ring Item có Memory Card hoặc Experience Binding riêng để mở trải nghiệm Digital Memory. Việc một account được cấp quyền vào Memory không làm mất binding riêng của Ring Item.

- **Chính sách quyền truy cập theo account:** Recipient không phải một system role riêng. Người nhận muốn truy cập Digital Memory sử dụng Customer account được Order Owner cấp quyền. Quyền có thể được cấp, thu hồi hoặc thay đổi theo policy mà không thay đổi Order ownership.

- **Chính sách đổi/reset PIN:** Order Owner có thể đổi PIN hoặc yêu cầu reset PIN của từng Memory Card sau khi xác thực account theo policy. Reset PIN không thay đổi Order ownership, Experience Binding hoặc Memory content. Recipient/account được grant access không có quyền đổi/reset PIN của card trừ khi một ownership-transfer flow riêng được định nghĩa trong tương lai. Sai PIN/lost credential chỉ ảnh hưởng card/binding liên quan, không khóa card còn lại của cùng Order.

- **Chính sách Shared Memory:** Nếu hai Ring Item được Customer chủ động thiết kế để cùng sử dụng một **Shared Memory Space**, mỗi Ring Item vẫn giữ Experience Binding và trạng thái activation riêng. Order Owner có thể cấp quyền vào Shared Memory cho account phù hợp mà không tạo thêm system role.

- **Chính sách Reciprocal Gift:** Với trường hợp hai người trao nhẫn và Memory cho nhau, unlock policy chỉ kiểm soát thời điểm account được chia sẻ có thể mở nội dung. Order Owner vẫn giữ quyền owner-level đối với Memory do mình quản lý, trừ khi có một quy trình chuyển ownership riêng được định nghĩa ngoài phạm vi hiện tại.

- **Chính sách Fingerprint Experience:** Với package Fingerprint, người nhận có thể truy cập Memory Page qua kênh Web được hỗ trợ. Trải nghiệm nâng cao **Fingerprint AR Reveal** được cung cấp trên Native App khi thiết bị hỗ trợ.

- **Chính sách Soundwave Experience:** Với package Soundwave, người nhận có thể truy cập Memory Page hoặc audio fallback trên Web. Trải nghiệm nâng cao **Soundwave AR Playback** được cung cấp trên Native App khi thiết bị hỗ trợ.

- **Chính sách không bắt buộc cài Native App:** Native App không được bắt buộc chỉ để nhận Ring Item hoặc truy cập Memory cơ bản. Nếu người nhận chưa cài app, Memora phải cung cấp Mobile Web fallback. Native App chỉ cần thiết cho các trải nghiệm nâng cao như AR hoặc NFC.

- **Chính sách quyền riêng tư của personalization:** QR, waveform hoặc fingerprint artwork trên sản phẩm chỉ là phương tiện liên kết/trải nghiệm, không phải phương thức xác thực danh tính. Fingerprint hiển thị cho trải nghiệm công khai chỉ được dùng artwork đã được xử lý phù hợp, không hiển thị dữ liệu fingerprint thô hoặc độ phân giải cao.

- **Chính sách Cancellation sau QC PASS:** Theo payment/cancellation policy đã chốt, khi Production đã hoàn tất và Ring Item đã đạt QC PASS, Cancellation Fee là **100% Order Total**. Giai đoạn này không còn khoản hoàn tiền do Customer chủ động hủy Order, trừ trường hợp Memora áp dụng một resolution khác vì lỗi của Memora.

- **Chính sách hoàn thành Order:** Order chỉ được chuyển sang `COMPLETED` khi tất cả Ring Item đã được bàn giao thành công hoặc từng item chưa thể bàn giao đã có resolution hợp lệ theo chính sách.

---

### D. Quy tắc xử lý rủi ro & Ngoại lệ (Exception Handling)

- **Rủi ro Payment 3 thất bại hoặc chưa xác nhận:** Ring Item phải tiếp tục ở trạng thái chờ bàn giao. Memora không được giao sản phẩm cho đến khi khoản thanh toán bắt buộc được xác nhận hoặc có quyết định ngoại lệ hợp lệ.

- **Rủi ro chargeback hoặc tranh chấp thanh toán:** Nếu phát sinh chargeback hoặc tranh chấp tài chính trước bàn giao, Memora phải chặn bàn giao và mở xử lý tài chính theo policy. Nếu phát sinh sau bàn giao, phải tạo incident để xử lý mà không tự ý xóa bằng chứng giao hàng hoặc hóa đơn.

- **Rủi ro Pickup nhưng người nhận không đến:** Nếu Customer/Recipient không đến đúng lịch, Ring Item giữ trạng thái READY_FOR_PICKUP và có thể được hẹn lại. Không được đánh dấu đã bàn giao.

- **Rủi ro OTP hoặc thông tin xác minh sai:** Với Pickup, Store Staff không được bàn giao sản phẩm nếu không xác minh được người nhận. Với Delivery, Delivery Staff không được hoàn tất giao hàng nếu OTP hoặc thông tin người nhận không hợp lệ. Các lần xác minh sai liên tiếp phải được giới hạn theo chính sách an toàn và người nhận có thể thực hiện lại theo quy trình recovery.

- **Rủi ro Delivery thất bại:** Nếu giao hàng không thành công hoặc sản phẩm đang được hoàn trả, Ring Item không được đánh dấu HANDED_OVER, Order không được hoàn tất và Warranty không được kích hoạt sai milestone.

- **Rủi ro Memory bị kích hoạt trước bàn giao:** Nếu Ring Item chưa có Proof of Delivery hợp lệ hoặc chưa đạt HANDED_OVER, Memory Card phải tiếp tục ACTIVATION_PENDING và không được mở quyền sử dụng cho Recipient.

- **Rủi ro Customer dùng Memory edit để thay đổi personalization đã khóa:** Nếu một thay đổi Memory cố thay thế Fingerprint/Soundwave source, recognition target, Engraving Surface hoặc placement gắn với sản phẩm vật lý, Memora phải từ chối thay đổi đó hoặc chuyển sang quy trình khác phù hợp. Memory edit chỉ được tác động dữ liệu số không làm thay đổi Production Design.

- **Rủi ro account được chia sẻ chưa hoàn tất xác minh Memory:** Ring Item có thể đã được bàn giao vật lý nhưng account người nhận vẫn chưa được cấp hoặc chưa hoàn tất xác minh quyền truy cập. Memora phải cho Order Owner cấp lại quyền hoặc cho account được chia sẻ xác minh lại mà không làm thay đổi trạng thái bàn giao vật lý.

- **Rủi ro hư hỏng trong vận chuyển:** Nếu sản phẩm bị hư hỏng trong quá trình giao, Memora phải ghi nhận bằng chứng và chuyển sang MF-06 để xử lý claim phù hợp. Không được coi đây là bàn giao thành công bình thường.

- **Rủi ro thiếu Ring Item khi giao:** Nếu Order phải giao hai Ring Item nhưng người nhận chỉ nhận được một item, Proof of Delivery phải phản ánh đúng item đã nhận. Item còn thiếu phải được xử lý riêng và Order chưa được COMPLETED.

- **Rủi ro Native App chưa được cài:** Người nhận phải được chuyển sang Mobile Web để tiếp tục các chức năng cơ bản. Chỉ đề nghị cài Native App nếu họ muốn sử dụng AR, NFC hoặc trải nghiệm nâng cao.

- **Rủi ro AR không nhận diện được sản phẩm:** Nếu Fingerprint AR Reveal hoặc Soundwave AR Playback không nhận diện ổn định, Memora phải cung cấp phương án fallback như QR, NFC hoặc mã truy cập hợp lệ để người nhận vẫn có thể mở trải nghiệm Memory.

- **Rủi ro hai Soundwave có waveform tương tự:** Nếu hai Ring Item có waveform giống hoặc gần giống nhưng liên kết tới Memory khác nhau, Memora phải dựa trên binding riêng của từng item, không được xác định Memory chỉ bằng hình dạng waveform.

- **Rủi ro thông tin truy cập Memory bị lộ:** Nếu mã hoặc quyền truy cập của một Memory Card bị lộ, Memora phải vô hiệu hóa hoặc thay mới quyền truy cập của card đó mà không làm thay đổi ownership hoặc xóa Memory hợp lệ.

- **Rủi ro nhập sai PIN nhiều lần:** Memora phải giới hạn số lần thử và có thể khóa tạm quyền truy cập theo policy. Việc một card bị khóa tạm không được làm toàn bộ Order hoặc card còn lại bị khóa theo.

- **Rủi ro một Memory Card bị mất/lộ PIN:** Memora phải cho Order Owner revoke binding hoặc reset PIN của đúng card bị ảnh hưởng sau khi xác thực. Card còn lại trong cùng Order và Memory hợp lệ không được tự động bị khóa hoặc xóa.

- **Rủi ro một Ring Item giao trước trong Reciprocal Gift:** Chỉ Memory Binding của Ring Item đã đáp ứng điều kiện unlock mới được kích hoạt, trừ khi unlock policy đã quy định rõ phải chờ cả hai Ring Item cùng hoàn tất.

---

### E. Điều kiện hoàn thành (Post-conditions)

MF-05 được xem là hoàn thành đối với từng Ring Item khi:

- Payment 3 bắt buộc đã được hoàn tất theo chính sách.
- Tổng payment của Order đã đạt đúng nghĩa vụ tài chính phải thanh toán.
- Ring Item đã được bàn giao đúng người bằng Pickup hoặc Delivery.
- Proof of Delivery đã được ghi nhận.
- Invoice phù hợp đã được phát hành hoặc cập nhật bằng chứng từ điều chỉnh hợp lệ.
- Warranty của Ring Item đã được kích hoạt đúng milestone.
- Experience Binding riêng của Ring Item đã được tạo.
- Ring Item đã có Proof of Delivery hợp lệ và đạt HANDED_OVER trước khi Memory Activation được phép bắt đầu.
- Nếu Order Owner cấp quyền Memory cho người nhận, Customer account tương ứng đã được xác định và xác minh theo policy.
- Memory Card hoặc Experience Binding đã được thiết lập quyền truy cập phù hợp và chuyển ACTIVE khi đủ điều kiện.
- Order Owner vẫn giữ quyền owner-level; Digital Memory được kích hoạt theo đúng quyền, binding và unlock policy của Ring Item.
- Việc cập nhật Memory content hoặc access permission không làm thay đổi Production Design đã LOCKED hay trạng thái QC của Ring Item.
- Một Ring Item được giao không làm thay đổi trạng thái bàn giao, Warranty hoặc Memory activation của Ring Item còn lại.
- Nếu tất cả Ring Item của Order đã được bàn giao hoặc có resolution hợp lệ, Order chuyển sang `COMPLETED`.
- Nếu phát sinh lỗi sau bàn giao, bảo hành, return, paid service hoặc data-rights request, yêu cầu được chuyển sang MF-06 theo phạm vi của flow tiếp theo.

---

---

## MF06

# 📌 MF-06 — Hậu mãi, Bảo hành, Dịch vụ tính phí, Đổi trả và Quyền dữ liệu

### A. Mục tiêu luồng nghiệp vụ

MF-06 xử lý các yêu cầu phát sinh sau khi Ring Item đã được bàn giao hoặc khi Customer cần Memora giải quyết một quyền hậu mãi hoặc quyền dữ liệu liên quan đến Order, Ring Item, Personalization Source hoặc Digital Memory.

Mục tiêu của MF-06 là bảo đảm mọi yêu cầu sau bán hàng được tiếp nhận, đánh giá, xử lý và đóng có bằng chứng rõ ràng; đồng thời không làm mất các chứng từ tài chính, lịch sử phê duyệt hoặc audit bắt buộc phải được giữ lại.

MF-06 quản lý bốn nhóm **Claim — yêu cầu hậu mãi chính thức**:

- **WARRANTY:** yêu cầu bảo hành.
- **PAID_SERVICE:** yêu cầu dịch vụ sửa chữa/chăm sóc có tính phí.
- **RETURN:** yêu cầu đổi/trả hoặc xử lý sản phẩm sau bàn giao.
- **DATA_RIGHTS:** yêu cầu liên quan đến quyền dữ liệu như thu hồi quyền truy cập, dừng xử lý, xóa hoặc ẩn danh dữ liệu đủ điều kiện.

Mỗi Claim phải được quản lý độc lập, có người chịu trách nhiệm, thời hạn xử lý và trạng thái SLA rõ ràng.

**SLA — Service Level Agreement** trong MF-06 được hiểu là thời hạn hoặc cam kết xử lý Claim theo chính sách hậu mãi của Memora.

**Chain of Custody** được hiểu là lịch sử kiểm soát Ring Item trong suốt quá trình Memora nhận, giữ, chuyển, sửa chữa và trả lại sản phẩm, nhằm chứng minh ai đã giữ sản phẩm, vào thời điểm nào và trong tình trạng nào.

**Các Actor tham gia trực tiếp trong MF-06:**

- **Customer:** tạo Claim, cung cấp bằng chứng, chấp nhận hoặc từ chối phương án xử lý và theo dõi tiến độ.
- **Store Staff:** tiếp nhận yêu cầu, hỗ trợ xác minh, nhận/trả Ring Item và cập nhật tình trạng Claim.
- **Manager:** xét duyệt Claim, quyết định phương án xử lý, lập kế hoạch repair/remake khi cần và thực hiện QC cuối sau sửa chữa hoặc làm lại.
- **Jeweler:** thực hiện repair/remake theo Work Order, mount/set Gemstone khi cần, vận hành Laser System cho personalization trên đúng Engraving Surface của Ring Template và thực hiện các công đoạn kim hoàn/finishing hợp lệ.
- **Delivery Staff:** vận chuyển Ring Item trong các trường hợp nhận/trả từ xa.
- **Administrator:** xử lý các yêu cầu DATA_RIGHTS liên quan đến quyền truy cập, retention, xóa hoặc ẩn danh dữ liệu.

---

### B. Điều kiện kích hoạt (Pre-conditions)

MF-06 có thể được kích hoạt khi Customer hoặc Staff tạo một Claim hợp lệ thuộc một trong bốn loại WARRANTY, PAID_SERVICE, RETURN hoặc DATA_RIGHTS.

Trước khi xử lý Claim, Memora phải xác định được:

- Customer hoặc người yêu cầu có quyền hợp lệ đối với Order, Ring Item hoặc dữ liệu liên quan.
- Claim đang áp dụng cho Ring Item, Order, Memory Binding hoặc dữ liệu nào.
- Chính sách đang áp dụng tại thời điểm phát sinh Claim.
- Thời hạn bảo hành, đổi trả hoặc điều kiện dịch vụ có liên quan, nếu Claim phụ thuộc thời hạn.
- Bằng chứng ban đầu cần thiết đã được cung cấp hoặc đã có yêu cầu bổ sung rõ ràng.
- Nếu Claim liên quan đến sản phẩm vật lý, tình trạng hiện tại của Ring Item phải được ghi nhận trước khi Memora tiếp nhận để xử lý.
- Nếu Claim liên quan đến dữ liệu, Memora phải xác minh quyền của người yêu cầu trước khi hiển thị, thay đổi hoặc xóa bất kỳ dữ liệu nhạy cảm nào.

---

### C. Các Chính sách & Quy tắc vận hành (Core Business Policies)

- **Chính sách tách biệt Claim:** WARRANTY, PAID_SERVICE, RETURN và DATA_RIGHTS là bốn loại Claim độc lập. Một Claim không được tự động chuyển thành loại khác mà không có quyết định và lý do rõ ràng.

- **Chính sách xác minh quyền:** Trước khi cung cấp thông tin nhạy cảm, quyết định hoàn tiền, xử lý sản phẩm hoặc thực hiện quyền dữ liệu, Memora phải xác minh ownership hoặc authorization — quyền sở hữu hoặc quyền được ủy quyền — của người yêu cầu.

- **Chính sách Triage:** Sau khi Claim được tạo, Store Staff/Support phải thực hiện **Triage — phân loại và đánh giá ban đầu** dựa trên loại Claim, policy version, thời hạn, tình trạng sản phẩm, bằng chứng và SLA áp dụng.

- **Chính sách quyết định của Manager:** Sau bước Triage, Manager đưa ra một trong các quyết định:
  - `APPROVED` — Claim đủ điều kiện để tiếp tục xử lý.
  - `NEED_MORE_INFO` — cần Customer bổ sung thông tin hoặc bằng chứng.
  - `REJECTED` — Claim không đủ điều kiện theo chính sách.

  Khi chọn NEED_MORE_INFO hoặc REJECTED, lý do phải được ghi rõ. Trường hợp REJECTED phải có hướng dẫn appeal — cách Customer yêu cầu xem xét lại — nếu policy cho phép.

- **Chính sách Claim Owner:** Mỗi Claim chưa hoàn tất phải luôn có một người hoặc bộ phận chịu trách nhiệm chính. Claim không được ở trạng thái đang xử lý nhưng không có owner.

- **Chính sách SLA:** Mỗi Claim phải có deadline và trạng thái SLA. Nếu Customer chưa cung cấp đủ bằng chứng cần thiết, SLA có thể được tạm dừng theo policy nhưng phải ghi nhận rõ lý do và thời điểm.

#### Chính sách WARRANTY

- WARRANTY được sử dụng khi Customer yêu cầu Memora xử lý lỗi hoặc vấn đề thuộc phạm vi bảo hành.
- Việc Claim có được miễn phí hay không phải dựa trên Warranty Policy và policy version áp dụng.
- Memora phải đánh giá defect — lỗi sản phẩm — cùng bằng chứng trước khi quyết định repair, remake, replace, refund, return hoặc deny.
- Nếu Warranty Policy xác định Claim được xử lý **không thu phí**, Repair/Remake không được tạo Service Quote, Payment hoặc Invoice bán hàng mới cho Customer. Chi phí vật tư, nhân công, laser và sản xuất lại phải được ghi nhận là chi phí hậu mãi/internal cost của Memora.
- Nếu Warranty Policy quy định Customer phải chịu một phần chi phí hợp lệ, nghĩa vụ tài chính đó phải được ghi rõ theo policy và không được ghi đè các payment/invoice lịch sử của Order gốc.
- Sản phẩm sau sửa chữa hoặc remake bắt buộc phải QC lại trước khi trả cho Customer.

#### Chính sách PAID_SERVICE

- PAID_SERVICE áp dụng khi Customer yêu cầu một dịch vụ không thuộc phạm vi bảo hành hoặc được quy định là dịch vụ có tính phí.
- Memora phải tạo **Service Quote** — báo giá dịch vụ — theo phiên bản giá hiện hành.
- Customer phải xem và chấp nhận Service Quote trước khi dịch vụ được thực hiện.
- Nếu policy yêu cầu thanh toán trước, Memora chỉ được bắt đầu công việc sau khi khoản thanh toán tương ứng được xác nhận.
- Doanh thu/phí của PAID_SERVICE phải được ghi nhận theo Claim và Service Quote tương ứng; **không được tạo một Ring Item thương mại mới trong Order gốc chỉ vì Repair/Remake**.
- Nếu Customer từ chối Service Quote, Claim chuyển sang `NO_ACTION` và Ring Item phải được trả lại theo Chain of Custody nếu Memora đang giữ sản phẩm.

#### Chính sách RETURN

- RETURN được sử dụng khi Customer yêu cầu đổi hoặc trả Ring Item sau bàn giao.
- Việc có chấp nhận Return, Refund, Replace hoặc phương án khác hay không phải dựa trên Return Policy, tình trạng sản phẩm và milestone của Order.
- Memora phải kiểm tra tình trạng Ring Item trước khi đưa ra resolution cuối cùng.
- Việc Refund không được xóa hoặc ghi đè giao dịch thanh toán cũ; Refund phải được ghi nhận như một nghiệp vụ tài chính riêng.

#### Chính sách DATA_RIGHTS

- DATA_RIGHTS được sử dụng khi người có quyền hợp lệ yêu cầu xử lý quyền liên quan đến dữ liệu.
- Administrator chịu trách nhiệm đánh giá và thực thi yêu cầu DATA_RIGHTS phù hợp.
- Tùy phạm vi yêu cầu và policy, Memora có thể:
  - Thu hồi link hoặc quyền truy cập.
  - Thu hồi hoặc thay đổi token/binding liên quan.
  - Dừng các hoạt động xử lý dữ liệu chưa hoàn tất.
  - Xóa dữ liệu đủ điều kiện.
  - Ẩn danh hoặc tối thiểu hóa dữ liệu phải giữ lại.
- Việc thực hiện DATA_RIGHTS phải xét đến raw personalization data, derived data, cache, share link và thời hạn xóa khỏi backup.
- Memora không được xóa invoice, ledger thanh toán, approval history hoặc audit bắt buộc phải giữ theo legal basis hoặc retention policy.

- **Chính sách Chain of Custody:** Mỗi lần Memora nhận, chuyển hoặc trả Ring Item phải ghi nhận tối thiểu người thực hiện, thời điểm, tình trạng sản phẩm và bằng chứng liên quan. Nếu có cơ chế niêm phong hoặc mã nhận diện sản phẩm, tình trạng đó cũng phải được ghi lại.

- **Chính sách After-sales Remake Lineage:** Nếu Manager phê duyệt Remake trong MF-06, Memora phải giữ **Ring Item gốc** làm tham chiếu thương mại và tạo một **After-sales Production Attempt/Work Order** mới dưới Claim. Attempt mới phải liên kết với Claim, Ring Item gốc, production attempt trước đó, tình trạng sản phẩm khi tiếp nhận, defect evidence, Manager Decision và Production Package/Production Design LOCKED được dùng để làm lại. Không được tạo thêm Ring Item bán hàng mới chỉ để biểu diễn một lần Remake.

- **Chính sách tài chính của Remake hậu mãi:** Cách tính phí phụ thuộc loại Claim:
  - Với **WARRANTY không thu phí**, Customer charge bằng 0 cho phần Repair/Remake được bảo hành; chi phí được ghi nhận là internal/warranty cost của Memora.
  - Với **PAID_SERVICE**, chi phí Customer phải trả chỉ được phát sinh từ Service Quote đã được Customer chấp nhận và payment policy tương ứng.
  - Payment/Invoice của Order gốc phải được giữ nguyên lịch sử; Claim không được ghi đè hoặc nhân đôi giao dịch cũ.

- **Chính sách Inventory và Costing hậu mãi:** Khi Repair/Remake cần Ring Blank, material hoặc Gemstone mới, việc cấp phát phải được ghi riêng cho Claim/After-sales Production Attempt theo cùng traceability chuẩn: Ring Blank template/material/standard size và resize note nếu dùng target size non-standard; Gemstone theo batch/lot hoặc certified item + certificate reference. Nếu unit cũ bị Scrap, hệ thống ghi inventory write-off/deduction, lý do, bằng chứng và internal/warranty cost hoặc service cost. Chain of Custody phải duy trì xuyên suốt.


- **Chính sách sửa chữa theo phiên bản LOCKED:** Repair hoặc Remake phải dựa trên Production Package/Production Design đã LOCKED trước đó, bao gồm đúng Ring Template, Engraving Surface và placement. Claim không được dùng để mở khóa hoặc chỉnh sửa phiên bản sản xuất cũ. Nếu Customer muốn một thiết kế vật lý khác, đó không còn là repair thông thường và phải đi qua controlled change/new Order/design flow phù hợp; phiên bản cũ vẫn được giữ nguyên cho audit.

- **Chính sách phân công sửa chữa:** Jeweler thực hiện các công đoạn repair/remake theo Work Order, bao gồm chuẩn bị phôi, mount/set Gemstone nếu cần, vận hành Laser System trên đúng Engraving Surface đã khóa và thực hiện finishing/công đoạn kim hoàn được phân công. Phạm vi hiện tại không có personalization engraving trên Gemstone. Jeweler không được tự thay đổi Production Package, surfaceId, placement hoặc cấu hình vật lý đã khóa.

- **Chính sách QC lại:** Mọi Ring Item đã Repair hoặc Remake phải được Manager kiểm tra QC lại trước khi Customer nhận lại sản phẩm. Jeweler trực tiếp sửa chữa không được tự xác nhận QC cuối cho chính Ring Item đó.
- QC sau Repair/Remake phải kiểm tra lại đúng Engraving Surface/placement, nội dung personalization, Ring Template và Gemstone setting nếu Ring Item có đá.

- **Chính sách quyết định Resolution:** Sau khi đánh giá kỹ thuật và QC, Manager là người quyết định resolution cuối cùng trong phạm vi thẩm quyền, có thể gồm:
  - Repaired — sửa chữa hoàn tất.
  - Remake — làm lại Ring Item.
  - Refund — hoàn tiền theo chính sách.
  - Replace — thay thế.
  - Return — trả sản phẩm lại Customer.
  - Deny — từ chối Claim.

- **Chính sách maker-checker:** Các quyết định Refund, Remake hoặc Scrap vượt ngưỡng do policy quy định phải có kiểm soát maker-checker; một người không được vừa đề xuất vừa tự phê duyệt quyết định vượt ngưỡng.

- **Chính sách không phá lịch sử bắt buộc:** Việc hậu mãi hoặc thực hiện quyền dữ liệu không được làm mất lịch sử Order, Payment, Invoice, Manager Approval hoặc audit bắt buộc phải giữ.

- **Chính sách Shared Memory:** Nếu hai Ring Item đang cùng liên kết tới một Shared Memory Space, việc thu hồi hoặc xóa một binding không được tự động xóa Memory Space vẫn đang được binding còn lại sử dụng.

- **Chính sách xóa toàn bộ Shared Memory:** Shared Memory chỉ được xóa toàn bộ khi người có quyền hợp lệ yêu cầu và không còn binding hoặc retention obligation nào ngăn việc xóa.

- **Chính sách đóng Claim:** Claim chỉ được đóng khi tất cả nghĩa vụ liên quan đã hoàn tất và có bằng chứng phù hợp, bao gồm xử lý sản phẩm, payment/refund hoặc Service Quote nếu có, QC, bàn giao lại, Chain of Custody, Remake lineage, inventory/costing liên quan, quyền dữ liệu và các bước retention cần thiết. Với Repair/Remake, Claim không được đóng trước khi sản phẩm đã đạt QC theo resolution và việc bàn giao lại/return disposition đã được ghi nhận.

---

### D. Quy tắc xử lý rủi ro & Ngoại lệ (Exception Handling)

- **Không xác minh được người yêu cầu:** Claim chuyển sang `NEEDS_VERIFICATION`. Memora không được tiết lộ dữ liệu nhạy cảm, hoàn tiền hoặc thực hiện quyết định quan trọng cho đến khi quyền được xác minh.

- **Nghi ngờ gian lận:** Claim phải được giữ ở bước xác minh và xử lý theo policy. Không được tự động Refund hoặc cung cấp dữ liệu chỉ dựa trên thông tin Customer khai báo.

- **Thiếu thông tin hoặc bằng chứng:** Claim chuyển sang NEED_MORE_INFO. Memora phải nêu rõ Customer cần bổ sung gì; SLA có thể tạm dừng nếu policy cho phép.

- **Customer từ chối Service Quote:** PAID_SERVICE chuyển sang `NO_ACTION`. Nếu Memora đang giữ Ring Item, sản phẩm phải được trả lại theo Chain of Custody.

- **Ring Item thất lạc trong quá trình vận chuyển hậu mãi:** Memora phải mở incident và xử lý trách nhiệm/bồi thường theo policy. Claim gốc không được đóng bằng một lý do không phản ánh đúng sự cố.

- **Không thể Repair:** Nếu Jeweler xác định sản phẩm không thể sửa đạt tiêu chuẩn, phải ghi nhận bằng chứng và đề xuất Remake, Replace hoặc Refund theo policy. Manager là người xem xét và phê duyệt resolution phù hợp.

- **Sửa chữa yêu cầu thay đổi Production Design:** Nếu phương án khắc phục đòi hỏi thay đổi Ring Template, material, size, Gemstone option, personalization source/content, Engraving Surface hoặc placement đã LOCKED, Memora không được sửa phiên bản cũ trong Claim. Manager phải chọn resolution khác như Remake theo đúng phiên bản cũ, Replace/Refund, hoặc chuyển Customer sang controlled change/new Order/design flow phù hợp.

- **QC sau sửa chữa không đạt:** Ring Item không được trả lại Customer. Phải tiếp tục Rework/Remake hoặc chọn resolution khác theo quyết định được phê duyệt.

- **Remake hậu mãi bị tính phí sai:** Nếu Claim là WARRANTY không thu phí mà hệ thống tạo Service Quote/Payment cho phần được bảo hành, hoặc nếu PAID_SERVICE bắt đầu sản xuất trước khi Service Quote/payment gate bắt buộc hoàn tất, tiến trình phải bị chặn và ledger phải được đối chiếu trước khi tiếp tục.

- **Remake làm mất lineage:** Nếu After-sales Production Attempt/Work Order mới không liên kết được với Claim, Ring Item gốc, Production Package LOCKED và attempt bị lỗi trước đó, Remake không được bắt đầu cho đến khi lineage được thiết lập đầy đủ.

- **Yêu cầu xóa dữ liệu xung đột với retention bắt buộc:** Memora phải khóa hoặc hạn chế quyền truy cập, tối thiểu hóa dữ liệu nếu phù hợp, ghi nhận legal basis và lên lịch xóa sau khi hết thời hạn bắt buộc. Không được tuyên bố đã xóa hoàn toàn nếu dữ liệu vẫn phải được giữ.

- **Xóa dữ liệu chỉ thành công một phần:** Claim DATA_RIGHTS chuyển sang `DELETION_PARTIAL`. Memora phải tiếp tục xử lý phần còn lại và thông báo rõ phạm vi chưa hoàn tất.

- **Xóa một binding trong Shared Memory:** Chỉ binding liên quan được revoke/xóa. Memory Space và binding còn lại không bị ảnh hưởng nếu vẫn hợp lệ.

- **Refund thất bại:** Claim không được đóng cho đến khi nghĩa vụ tài chính được giải quyết hoặc có resolution khác được ghi nhận rõ ràng.

- **Claim vượt SLA:** Phải được đánh dấu quá hạn, giữ nguyên Claim Owner và tiếp tục xử lý; không được tự động đóng Claim chỉ vì đã quá deadline.

---

### E. Điều kiện hoàn thành (Post-conditions)

MF-06 được xem là hoàn thành đối với một Claim khi:

- Người yêu cầu đã được xác minh quyền phù hợp.
- Claim đã được phân loại đúng một trong bốn loại WARRANTY, PAID_SERVICE, RETURN hoặc DATA_RIGHTS.
- Triage đã hoàn tất.
- Manager Decision đã được ghi nhận khi Claim cần phê duyệt.
- Mọi Service Quote cần thiết đã được Customer chấp nhận hoặc Claim đã chuyển NO_ACTION hợp lệ.
- Chain of Custody của Ring Item đầy đủ nếu sản phẩm vật lý được Memora tiếp nhận.
- Mọi Repair hoặc Remake đã hoàn tất theo Production Package phù hợp.
- Nếu có Remake, After-sales Production Attempt/Work Order mới đã được liên kết đầy đủ với Claim, Ring Item gốc và production attempt trước đó; không tạo thêm Ring Item thương mại trong Order gốc.
- Cách tính phí đã đúng loại Claim: WARRANTY theo Warranty Policy; PAID_SERVICE theo Service Quote đã được chấp nhận; không có payment/invoice trùng với Order gốc.
- Inventory issue, Scrap/write-off và internal/warranty/service cost liên quan đã được ghi nhận khi có phát sinh.
- Nếu Ring Item có Gemstone, Gemstone đã được mount/set đúng cấu hình; nếu có laser personalization, kết quả vẫn nằm đúng Engraving Surface và placement của phiên bản LOCKED.
- Ring Item sau Repair/Remake đã được QC lại và có kết quả hợp lệ.
- Resolution cuối cùng của Claim đã được ghi nhận.
- Refund hoặc nghĩa vụ tài chính liên quan đã được xử lý nếu có.
- Ring Item đã được trả lại hoặc bàn giao theo phương án đã chốt nếu Claim liên quan đến sản phẩm vật lý.
- DATA_RIGHTS đã được thực hiện trong phạm vi pháp lý và retention policy cho phép nếu Claim liên quan dữ liệu.
- Không còn bước xử lý bắt buộc nào chưa có owner hoặc evidence.
- Claim có bằng chứng hoàn tất và được chuyển sang trạng thái đóng.
- Invoice, ledger, approval history và audit bắt buộc vẫn được giữ nguyên theo policy.
- Nếu có dữ liệu chưa thể xóa ngay vì retention bắt buộc, lịch xử lý tiếp theo phải được ghi rõ trước khi Claim được xem là hoàn tất về mặt nghiệp vụ.

---
