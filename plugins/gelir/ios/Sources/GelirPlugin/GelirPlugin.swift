import Capacitor
import Foundation
import GoogleMobileAds
import StoreKit
import UIKit
import UserMessagingPlatform

/// Reklam (Google AdMob) köprüsü ve Apple'ın abonelik yönetim sayfası. JS tarafı: src/gelir.ts
/// Satın alma burada değildir: RevenueCat eklentisi yapar (@revenuecat/purchases-capacitor).
@objc(GelirPlugin)
public class GelirPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "GelirPlugin"
    public let jsName = "Gelir"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "manage", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "adsInit", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "adsPrivacy", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "loadAd", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "showAd", returnType: CAPPluginReturnPromise)
    ]

    private var ads: AdBox?

    // MARK: - Abonelik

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

/// Gerçek AdMob birimi yalnız App Store kurulumunda kullanılır. TestFlight da release
/// derlemesidir; orada görülen gerçek reklam geçersiz trafik sayılıp hesabı askıya aldırabilir.
/// App Store makbuzunun adı "receipt", TestFlight'ınki "sandboxReceipt"tir.
enum ReklamGuvenligi {
    static func birim(_ gercek: String, odullu: Bool) -> String {
        if Bundle.main.appStoreReceiptURL?.lastPathComponent == "receipt" { return gercek }
        return odullu ? "ca-app-pub-3940256099942544/1712485313" : "ca-app-pub-3940256099942544/4411468910"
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
                if reward == nil { reward = try await RewardedAd.load(with: ReklamGuvenligi.birim(unit, odullu: true), request: request()) }
            } else if inter == nil {
                inter = try await InterstitialAd.load(with: ReklamGuvenligi.birim(unit, odullu: false), request: request())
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
