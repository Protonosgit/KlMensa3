"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import shared from "@/styles/shared.module.css";
import styles from "./DetailsModal.module.css";
import StarRating from "./Starrating";
import { getCookie } from "@/app/utils/client-utils";
import toast from "react-hot-toast";
import { getNutritionForId, rateMeal, sendSystemTGMessage } from "@/app/utils/database-actions";
import {
  BadgePlusIcon,
  Bookmark,
  Bot,
  Clock10Icon,
  FlagIcon,
  Flame,
  InfoIcon,
  Leaf,
  MaximizeIcon,
  MoonIcon,
  SaladIcon,
  Scale,
  Share2Icon,
  SoupIcon,
  SparklesIcon,
  StarOff,
  XIcon,
} from "lucide-react";
import VeganIcon from "../../public/icons/VeganIcon.svg";
import VeggieOpIcon from "../../public/icons/VeggieOpIcon.svg";
import VeganOpIcon from "../../public/icons/VeganOpIcon.svg";
import EmptyPlate from "../../public/icons/EmptyPlate.svg";
import { useModalStore } from "@/app/utils/contextStore";
const UploadBox = dynamic(() => import("./UploadBox"), {
  ssr: false,
  loading: () => null,
});

export default function MealModal() {
  const { isOpen, meal, closeModal } = useModalStore();
  const [user, setUser] = useState(null);
  const [settings, setSettings] = useState(null);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [selectedAdditive, setSelectedAdditive] = useState("");
  const [submittedRating, setSubmittedRating] = useState(0);
  const [selectedVariant, setSelectedVariant] = useState(0);
  const [nutrition, setNutrition] = useState(null);
  const mounted = useRef(true);


  const requestCloseModal = useCallback(() => {
    setSubmittedRating(0);
    closeModal();
    try {
      window.history.replaceState(null, '', "/");
    } catch (e) {}
  }, [closeModal]);

  // Detect back gesture on Android, Windows and maybe ios and close modal if open
  useEffect(() => {
    const handlePopState = () => {
      if (isOpen) closeModal();
    };

    const handleEscapePress = (event) => {
      if (event.key === "Escape" && isOpen) {
        closeModal();
        try {
          window.history.back();
        } catch (e) {}
      }
    };

    document.addEventListener("keydown", handleEscapePress);
    window.addEventListener("popstate", handlePopState);
    return () => {
      window.removeEventListener("popstate", handlePopState);
      document.removeEventListener("keydown", handleEscapePress);
    };
  }, [isOpen, closeModal]);

  //settings and userdata
  const safeJSONParse = (str) => {
    try {
      return JSON.parse(str);
    } catch (e) {
      console.log(e);
      return null;
    }
  };

  async function loadStars(currentSelectedVariant) {
    const currentRatings = localStorage.getItem("ownedRatings") || "[]";
    const ratings = safeJSONParse(currentRatings) || [];
    const currentTargetId = currentSelectedVariant === 1 ? meal?.legacyId_alt : meal?.legacyId;

    if (!currentTargetId) return;
    const targetRating = ratings.find((r) => r.Id === currentTargetId);
    setSubmittedRating(Number(targetRating?.stars) || 0);
  }

  async function loadNutrition (id) {
    if (!id) return;
    if (settings?.nutritionai === false) return null;
    try {
      const res = await getNutritionForId(id);
      if (!mounted.current) return;
      setNutrition(res?.data?.[0] || null);
    } catch (e) {
      if (!mounted.current) return;
      setNutrition(null);
    }
  }

  useEffect(() => {
    setSelectedAdditive("");
    setSelectedVariant(0);
    // load settings from cookie (fast path and avoid deep compares)
    const settingsCookie = getCookie("settings");
    if (settingsCookie) setSettings(settingsCookie);

    loadStars(0);

    const bookmarkdata = localStorage.getItem("bookmarks");
    const bookmarks = bookmarkdata ? safeJSONParse(bookmarkdata) || [] : [];
    setIsBookmarked(Boolean(bookmarks && meal?.murmurID && bookmarks.includes(meal?.murmurID)));

    if (isOpen) loadNutrition(meal?.murmurID);
  }, [meal, isOpen]);

  useEffect(() => {
    // Read simple user cookie if present
    const tokenObject = getCookie("account_data");
    setUser(tokenObject);

    return () => {
      mounted.current = false;
    };
  }, []);

  function saveRatingLocal(ratingNow) {
    const currentRatings = localStorage.getItem("ownedRatings") || "[]";
    const ratings = safeJSONParse(currentRatings) || [];
    const currentTargetId = selectedVariant === 0 ? meal?.legacyId : meal?.legacyId_alt;

    if (!currentTargetId) return;

    if(ratingNow === null) {
      const index = ratings.findIndex((r) => r.Id === currentTargetId);
      if (index !== -1) ratings.splice(index, 1);

      try {
        localStorage.setItem("ownedRatings", JSON.stringify(ratings));
      } catch (e) {}
      return;
    }

    const targetRating = ratings.find((r) => r.Id === currentTargetId);

    if (targetRating) targetRating.stars = ratingNow;
    else ratings.push({ Id: currentTargetId, stars: ratingNow });
    
    try {
      localStorage.setItem("ownedRatings", JSON.stringify(ratings));
    } catch (e) {}
  }

  // Handle publish / update comment
  async function handleSubmitRating(rating) {
      const previous = submittedRating;
      setSubmittedRating(rating);
      const currentTargetlId = selectedVariant === 0 ? meal?.legacyId : meal?.legacyId_alt;
      try {
        const res = await rateMeal(currentTargetlId, rating);

        if(!res?.error) {
          saveRatingLocal(rating);
          toast.success("Rating saved");
        } else {
          toast.error(res?.error);
          setSubmittedRating(previous);
        }
        
      } catch (err) {
        setSubmittedRating(previous);
        toast.error("Failed to save rating");
        console.error(err);
      }
    }

    // Mealtype: \n

  // Handle reporting a comment or image.
  async function handleRequestImageTakedown() {
    const answer = prompt("Please provide the reason for the takedown", "Accidental upload");
    if(!answer) return;
    if(answer.length > 0 && answer.length < 31) {
      // This is vulnerable to hijacking but it will be reworked soon and im not stupid
      await sendSystemTGMessage(`Image reported with reason: ${answer} \n <a href="https://mensa-kl.de/meals/${meal?.selectedVariant === 0 ? meal?.legacyId : meal?.legacyId_alt}">Item</a>`);
      toast.success("Request sent!");
    } else {
      toast.error("Invalid reason");
    }
    // toast("Under construction!", { icon: "🚧" });
  }

  // Handle bookmark
  function handleBookmark(e) {
      e?.preventDefault();
      const bookmarkdata = localStorage.getItem("bookmarks");
      const bookmarks = bookmarkdata ? safeJSONParse(bookmarkdata) || [] : (localStorage.setItem("bookmarks", "[]"), [] || []);
      const idx = bookmarks.indexOf(meal?.murmurID);

      if (idx !== -1) bookmarks.splice(idx, 1);
      else bookmarks.push(meal?.murmurID);
      
      localStorage.setItem("bookmarks", JSON.stringify(bookmarks));
      setIsBookmarked((prev) => !prev);
    }

  // function pctToHue(pct = 0, invert = true) {
  //   const value = Math.max(0, Math.min(100, Number(pct || 0))) / 100;
  //   return invert ? 120 - 120 * value : 120 * value;
  // }

  // function getScoreStyle(pct) {
  //   const hue = pctToHue(pct, false); // true => 0% = green, 100% = red
  //   const softBg = `hsla(${hue}, 85%, 50%, 0.25)`;
  //   return {
  //     background: softBg,
  //   };
  // }

  // Render the meal title based on settings.
const MealTitle = () => {
    const titleArray =
      selectedVariant === 0 ? meal?.titleReg || [] : meal?.titleAlt || [];
    const additivesArray =
      selectedVariant === 0
        ? meal?.titleRegAdditives || []
        : meal?.titleAltAdditives || [];

    if (settings?.threebar)
      return (
        <ul className={styles.popupTitleBullets}>
          {titleArray?.map((titlepart, index) => (
            <li
              key={index}
              className={
                additivesArray[index]?.includes(selectedAdditive)
                  ? styles.highlighted
                  : undefined
              }
            >
              {titlepart.trim().replace(", ", "")}
            </li>
          ))}
        </ul>
      );

    return (
      <h2 className={styles.popupTitle}>
        {titleArray?.map((titlepart, index) => (
          <span
            className={
              additivesArray[index]?.includes(selectedAdditive)
                ? styles.highlighted
                : undefined
            }
            key={index}
          >
            {titlepart}
          </span>
        ))}
      </h2>
    );
  }


  const FreitextInfo = () => {
    const freilist = meal?.mergedFreitextList || [];
    return (
      <>
        {freilist.length > 0 && (
          <>
          <div className={shared.divider} />
            <div className={styles.sectionTitle}>
              <p>Information</p>
            </div>
          </>
        )}

        {freilist.map((freitext, index) => (
          <div key={index} className={styles.infoText}>
            {freitext?.includes("Uhr") ? (
              <Clock10Icon size={18} className={styles.otherIcon} />
            ) : freitext?.includes("DIY") ? (
              <Scale size={18} className={styles.otherIcon} />
            ) : freitext?.includes("Vegetarisch") ? (
              <Leaf size={18} className={styles.otherIcon} />
            ) : (
              <InfoIcon size={18} className={styles.otherIcon} />
            )}
            <p>{freitext}</p>
          </div>
        ))}
      </>
    );
  }

  if (!meal || !isOpen) return null;


  return (
    <div
      title=""
      className={shared.popupOverlay}
      onClick={() => {
        requestCloseModal();
      }}
    >
      <div className={shared.popupContent} onClick={(e) => e.stopPropagation()}>
        <div className={styles.popupImageContainer}>
          {/* Error handling removed for now */}
          {(meal?.image && selectedVariant === 0) || (meal?.altImage && selectedVariant === 1) ? (
            <Image
              priority
              src={selectedVariant == 0 ? meal?.imageUrl : meal?.altImageUrl}
              alt="dish-image"
              title={"Meal image"}
              className={styles.popupImage}
              width={640}
              height={310}
            />
          ) : (
            <div className={styles.emptyPlate}>
              <EmptyPlate />
            </div>
          )}

          <div className={styles.overlayLocationBar}>
            <p title="Location" className={styles.popupLocation}>
              {meal.dpartname}

              {meal?.dpname == "Robotic Kitchen" || meal?.dpname == "Taste the Future" ||
              meal?.dpname == "Frische ausgewogene Bowls" ? (
                <Bot size={20} className={styles.otherIcon} />
              ) : (
                ""
              )}
              {meal?.dpartname == "Grill" ? (
                <Flame size={20} className={styles.otherIcon} />
              ) : (
                ""
              )}
              {meal?.dpartname == "Abendmensadonotuse" ? (
                <MoonIcon size={20} className={styles.otherIcon} />
              ) : (
                ""
              )}
              {meal?.dpartname == "Salatbüfett" ? (
                <SaladIcon size={20} className={styles.otherIcon} />
              ) : (
                ""
              )}
              {meal?.dpartname == "Eintopf 1" ||
              meal?.dpartname == "Eintopf 2" ? (
                <SoupIcon size={20} className={styles.otherIcon} />
              ) : (
                ""
              )}
              {meal?.altType === 1 ? (
                <VeggieOpIcon className={styles.greenIcon} />
              ) : (
                ""
              )}
              {meal?.altType === 2 ? (
                <VeganOpIcon className={styles.greenIcon} />
              ) : (
                ""
              )}
              {meal?.altType === 3 ? (
                <BadgePlusIcon className={styles.otherIcon} />
              ) : (
                ""
              )}
              {meal?.menuekennztext == "V+" ? (
                <VeganIcon className={styles.greenIcon} />
              ) : (
                ""
              )}
            </p>
          </div>

          <div className={styles.overlayActionsBar}>
            <div
              className={styles.popupActionButton}
              style={{ display: submittedRating ? "flex" : "none" }}
              onClick={(e) => {
                handleSubmitRating(null);
              }}
            >
              <StarOff size={18} />
            </div>

            <div
              className={styles.popupActionButton}
              title="Share meal link"
              onClick={() =>
                navigator.clipboard.writeText(
                  `${process.env.NEXT_PUBLIC_CURRENT_DOMAIN}?artid=` +
                    meal?.murmurID,
                ) && toast.success("Link copied to clipboard!")
              }
            >
              <Share2Icon size={18} />
            </div>
            <div
              className={styles.popupActionButton}
              title={isBookmarked ? "Remove bookmark" : "Bookmark meal"}
              onClick={(e) => handleBookmark(e)}
            >
              <Bookmark
                size={18}
                className={
                  isBookmarked ? styles.bookmarkActive : styles.bookmark
                }
              />
            </div>

            <button
              onClick={requestCloseModal}
              className={styles.popupActionButton}
            >
              <XIcon size={20} />
            </button>
          </div>
        </div>

        {/* Render meal details, comments and action buttons */}
        <div className={styles.popupDetails}>
          <MealTitle />

          <div className={styles.popupPriceRating}>
            <span title="Price" className={styles.popupPrice}>
              {(meal?.price &&
                meal?.price[parseInt(settings?.pricecat) || 0] + "€") ||
                ""}
            </span>
            <div className={styles.popupRating}>
              <div
                className={shared.tooltipWrapper}
                role="button"
                tabIndex={0}
                aria-label="Rate this meal"
              >
                <StarRating
                  disabled={!user || !meal?.legacyId}
                  commonRating={
                    selectedVariant == 0 ? meal?.rating : meal?.altRating
                  }
                  submittedRating={submittedRating}
                  setSubmittedRating={setSubmittedRating}
                  starsSet={(rating) => handleSubmitRating(rating)}
                />
                {/* <span
                  className={`${shared.tooltipBubble} ${
                    showTooltip ? shared.triggerTooltip : ""
                  }`}
                  role="tooltip"
                >
                  Click to rate this meal!
                </span> */}
              </div>
              <span className={styles.ratingCount}>
                (
                {(selectedVariant == 0
                  ? meal?.rating_amt
                  : meal?.altRating_amt) || "0"}
                )
              </span>
            </div>
          </div>

          {/* Alternative options */}
          {meal?.altType > 0 && (
            <div
              className={styles.altBox}
              style={{
                backgroundColor:
                  meal.altType === 3 ? "var(--darkbox-bg)" : null,
                color: meal.altType === 3 ? "var(--main-text)" : null,
              }}
              onClick={() => {
                setSelectedVariant(selectedVariant === 0 ? 1 : 0);
                loadStars(selectedVariant === 0 ? 1 : 0);
              }}
            >
              {meal.altType === 1 && (
                <VeggieOpIcon size={20} className={styles.altIcon} />
              )}
              {meal.altType === 2 && (
                <VeganOpIcon size={20} className={styles.altIcon} />
              )}
              {meal.altType === 3 && (
                <BadgePlusIcon size={20} className={styles.altIcon} />
              )}
              <div>
                <p className={styles.altTitle}>
                  {meal?.altType === 2
                    ? "Vegan"
                    : meal?.altType === 1
                      ? "Veggie"
                      : ""}{" "}
                  Alternative
                </p>
                <p className={styles.altDescription}>{meal?.titleAlt.flat()}</p>
              </div>
              <MaximizeIcon
                size={20}
                className={`${styles.swapIcon} ${
                  selectedVariant === 1 ? styles.activeColor : ""
                }`}
              />
            </div>
          )}

          {/* Additional information */}
          <FreitextInfo />

          {/* Additive chips */}
          <div className={styles.detailsSection}>
            <div className={shared.divider} />
            <div className={styles.sectionTitle}>
              <p>Additives</p>
              <p className={styles.sectionContext}>Includes all variants</p>
            </div>
            {meal?.zsnumnamen?.length > 1 ? (
              <div className={styles.dietaryTagContainer}>
                {" "}
                {meal.zsnumnamen?.map((additive) => (
                  <div
                    title={additive?.name}
                    onClick={() => setSelectedAdditive(additive?.code)}
                    className={styles.dietaryTag}
                    style={{
                      opacity:
                        selectedVariant === 0
                          ? meal?.titleRegAdditives
                              ?.flat()
                              .includes(additive?.code) ||
                            !meal?.titleAltAdditives
                              ?.flat()
                              ?.includes(additive?.code)
                            ? 1
                            : 0.35
                          : !meal?.titleRegAdditives
                                .flat()
                                ?.includes(additive?.code) ||
                              meal?.titleAltAdditives
                                ?.flat()
                                ?.includes(additive?.code)
                            ? 1
                            : 0.35,
                    }}
                    key={additive?.code}
                  >
                    {additive?.name}
                  </div>
                ))}
              </div>
            ) : (
              <p className={styles.sectionContext}>No special additives</p>
            )}
          </div>

          {/* Nutrition */}

              {nutrition && selectedVariant === 0 ? (
                <div className={styles.detailsSection}>
                  <div className={shared.divider} />
                  <div className={styles.sectionTitle}>
                    <p>Nutrition</p>
                    <p className={styles.sectionContext}>
                      <SparklesIcon size={18} />
                      AI powered
                    </p>
                  </div>
                  <table
                    title="Nutritional value is estimated by ai and can be wrong"
                    className={styles.nutritionTable}
                  >
                    <thead>
                      <tr>
                        <th>Calories</th>
                        <th>Protein</th>
                        <th>Fat</th>
                        <th>Carbs</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>{nutrition?.calories + " kcal" || "..." }</td>
                        <td>{nutrition?.protein + " g" || "..." }</td>
                        <td>{nutrition?.fat + " g" || "..." + " g"}</td>
                        <td>{nutrition?.carbs + " g" || "..."}</td>
                      </tr>
                    </tbody>
                  </table>
                  <div className={styles.nutriBarBox}>
                    <div style={{marginLeft: nutrition?.score+"%" }} className={styles.nutriBar} />
                  </div>
                  {/* <a href="https://ernaehrung.de/tipps/allgemeine_infos/">More information</a> */}
                </div>
              ) : null}

          {/* Image upload section */}
          <div className={shared.divider} />
          <div className={styles.detailsSection}>
            <div className={styles.sectionTitle}>
              <p>Submit image</p>
            </div>
            <UploadBox mealId={meal?.legacyId} />
            <div
              className={shared.centerFlat}
              title="Report image for takedown"
              onClick={() => handleRequestImageTakedown()}
            >
              Request image removal
              <FlagIcon style={{ marginLeft: "5px" }} size={15} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
