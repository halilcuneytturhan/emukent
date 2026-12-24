import Capacitor
import Foundation
import GoogleMobileAds
import StoreKit
import UIKit
import UserMessagingPlatform

/// Satın alma (StoreKit 2) ve reklam (Google AdMob) köprüsü. JS tarafı: src/gelir.ts
///
/// Altın paketleri: işlem JS'e "purchase" olayıyla gider; oyun kaydı yazınca `finish` çağrılır.
/// Arada uygulama kapanırsa işlem bitmemiş kalır ve sonraki açılışta yeniden gelir, para kaybolmaz.
/// Abonelik: hak `Transaction.currentEntitlements`tan okunur; süresi dolan ya da iade edilen listede çıkmaz.
@objc(GelirPlugin)
public class GelirPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "GelirPlugin"
    public let jsName = "Gelir"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "begin", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "owned", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "products", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "manage", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "buy", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "finish", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "restore", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "adsInit", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "adsPrivacy", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "loadAd", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "showAd", returnType: CAPPluginReturnPromise)
    ]

    private var updates: Task<Void, Never>?
    private var ads: AdBox?

    deinit { updates?.cancel() }

    // MARK: - Satın alma

    /// Dinlemeyi başlatır, yarım kalmış işlemleri yollar, etkin abonelikleri döndürür.
    @objc func begin(_ call: CAPPluginCall) {
        if updates == nil {
            updates = Task { [weak self] in
                for await result in Transaction.updates { await self?.deliver(result) }
            }
        }
        Task {
            for await result in Transaction.unfinished { await self.deliver(result) }
            call.resolve(["owned": await self.owned()])
        }
    }

    @objc func owned(_ call: CAPPluginCall) {
        Task { call.resolve(["owned": await self.owned()]) }
    }

    /// Apple'ın abonelik yönetim sayfası; sayfa kapanınca döner.
    @objc func manage(_ call: CAPPluginCall) {
        Task { @MainActor in
            guard let scene = self.bridge?.viewController?.view.window?.windowScene else { call.reject("sahne"); return }
            do {
                try await AppStore.showManageSubscriptions(in: scene)
                call.resolve()
            } catch {
                call.reject(error.localizedDescription)
            }
        }
    }

    @objc func products(_ call: CAPPluginCall) {
        let ids = call.getArray("ids", String.self) ?? []
        Task {
            do {
                let list = try await Product.products(for: ids)
                var out: [[String: Any]] = []
                for product in list { out.append(await self.describe(product)) }
                call.resolve(["products": out])
            } catch {
                call.reject(error.localizedDescription)
            }
        }
    }

    /// Fiyat metni mağazanındır. Deneme yalnız bu Apple hesabının hakkı varsa bildirilir.
    private func describe(_ p: Product) async -> [String: Any] {
        var d: [String: Any] = ["id": p.id, "price": p.displayPrice, "amount": NSDecimalNumber(decimal: p.price).doubleValue]
        guard let s = p.subscription else { return d }
        if s.subscriptionPeriod.unit == .year { d["monthly"] = (p.price / 12).formatted(p.priceFormatStyle) }
        if let offer = s.introductoryOffer, offer.paymentMode == .freeTrial, await s.isEligibleForIntroOffer {
            d["trial"] = offer.period.value * offer.periodCount
            switch offer.period.unit {
            case .day: d["unit"] = "day"
            case .week: d["unit"] = "week"
            case .month: d["unit"] = "month"
            case .year: d["unit"] = "year"
            @unknown default: d["trial"] = nil
            }
        }
        return d
    }

    @objc func buy(_ call: CAPPluginCall) {
        guard let id = call.getString("id") else { call.reject("id"); return }
        Task {
            do {
                guard let product = try await Product.products(for: [id]).first else { call.reject("yok"); return }
                switch try await self.purchase(product) {
                case .success(let result):
                    if case .verified = result {
                        await self.deliver(result)
                        call.resolve(["status": "ok"])
                    } else {
                        call.resolve(["status": "error"])
                    }
                case .pending: call.resolve(["status": "pending"])
                case .userCancelled: call.resolve(["status": "cancel"])
                @unknown default: call.resolve(["status": "error"])
                }
            } catch {
                call.reject(error.localizedDescription)
            }
        }
    }

    @MainActor private func purchase(_ product: Product) async throws -> Product.PurchaseResult {
        try await product.purchase()
    }

    @objc func finish(_ call: CAPPluginCall) {
        let tx = call.getString("tx") ?? ""
        Task {
            for await result in Transaction.unfinished {
                if case .verified(let t) = result, String(t.id) == tx { await t.finish() }
            }
            call.resolve()
        }
    }

    @objc func restore(_ call: CAPPluginCall) {
        Task {
            do {
                try await AppStore.sync()
                call.resolve(["owned": await self.owned()])
            } catch {
                call.reject(error.localizedDescription)
            }
        }
    }

    private func deliver(_ result: VerificationResult<Transaction>) async {
        guard case .verified(let t) = result else { return }
        if t.revocationDate != nil {
            await t.finish()
            notifyListeners("revoked", data: ["id": t.productID])
            return
        }
        let active = !t.isUpgraded && (t.expirationDate.map { $0 > Date() } ?? true)
        notifyListeners("purchase", data: ["id": t.productID, "tx": String(t.id), "active": active], retainUntilConsumed: true)
    }

    private func owned() async -> [String] {
        var ids: [String] = []
        for await result in Transaction.currentEntitlements {
            if case .verified(let t) = result, t.revocationDate == nil { ids.append(t.productID) }
        }
        return ids
    }

    // MARK: - Reklam

    /// AB onay formunu gerekirse gösterir, sonra SDK'yı açar. Takip izni (ATT) istenmez.
    @objc func adsInit(_ call: CAPPluginCall) {
        Task { @MainActor in
            let info = ConsentInformation.shared
            do {
                try await info.requestConsentInfoUpdate(with: RequestParameters())
                if let vc = self.bridge?.viewController { try await ConsentForm.loadAndPresentIfRequired(from: vc) }
            } catch {
                CAPLog.print("Reklam onayı: \(error.localizedDescription)")
            }
            let ok = info.canRequestAds
            if ok, self.ads == nil {
                MobileAds.shared.requestConfiguration.maxAdContentRating = .general
                await MobileAds.shared.start()
                self.ads = AdBox()
            }
            call.resolve(["ok": ok, "privacy": info.privacyOptionsRequirementStatus == .required])
        }
    }

    @objc func adsPrivacy(_ call: CAPPluginCall) {
        Task { @MainActor in
            guard let vc = self.bridge?.viewController else { call.reject("vc"); return }
            do {
                try await ConsentForm.presentPrivacyOptionsForm(from: vc)
                call.resolve()
            } catch {
                call.reject(error.localizedDescription)
            }
        }
    }

    @objc func loadAd(_ call: CAPPluginCall) {
        let unit = call.getString("unit") ?? "", rewarded = call.getBool("rewarded") ?? false
        Task { @MainActor in
            guard let ads = self.ads, !unit.isEmpty else { call.resolve(["ok": false]); return }
            call.resolve(["ok": await ads.load(unit: unit, rewarded: rewarded)])
        }
    }

    @objc func showAd(_ call: CAPPluginCall) {
        let rewarded = call.getBool("rewarded") ?? false
        Task { @MainActor in
            guard let ads = self.ads, let vc = self.bridge?.viewController else { call.resolve(["shown": false, "earned": false]); return }
            let r = await ads.show(rewarded: rewarded, from: vc)
            call.resolve(["shown": r.shown, "earned": r.earned])
        }
    }
}

@MainActor
final class AdBox: NSObject, FullScreenContentDelegate {
    private var reward: RewardedAd?
    private var inter: InterstitialAd?
    private var done: CheckedContinuation<(shown: Bool, earned: Bool), Never>?
    private var earned = false

    private func request() -> Request {
        let r = Request(), e = Extras()
        e.additionalParameters = ["npa": "1"]
        r.register(e)
        return r
    }

    func load(unit: String, rewarded: Bool) async -> Bool {
        do {
            if rewarded {
                if reward == nil { reward = try await RewardedAd.load(with: unit, request: request()) }
            } else if inter == nil {
                inter = try await InterstitialAd.load(with: unit, request: request())
            }
            return true
        } catch {
            CAPLog.print("Reklam yüklenemedi: \(error.localizedDescription)")
            return false
        }
    }

    func show(rewarded: Bool, from vc: UIViewController) async -> (shown: Bool, earned: Bool) {
        guard done == nil, rewarded ? reward != nil : inter != nil else { return (false, false) }
        earned = false
        return await withCheckedContinuation { c in
            done = c
            if rewarded, let ad = reward {
                ad.fullScreenContentDelegate = self
                ad.present(from: vc) { [weak self] in self?.earned = true }
            } else if let ad = inter {
                ad.fullScreenContentDelegate = self
                ad.present(from: vc)
            }
        }
    }

    private func end(_ shown: Bool) {
        reward = done != nil && reward?.fullScreenContentDelegate === self ? nil : reward
        inter = done != nil && inter?.fullScreenContentDelegate === self ? nil : inter
        done?.resume(returning: (shown, earned))
        done = nil
    }

    func adDidDismissFullScreenContent(_ ad: FullScreenPresentingAd) { end(true) }

    func ad(_ ad: FullScreenPresentingAd, didFailToPresentFullScreenContentWithError error: Error) { end(false) }
}
