import Image from "next/image";
import { Star, Bot, SoupIcon, SaladIcon, Flame, MoonIcon, BadgePlusIcon } from "lucide-react";
import styles from "./MealCard.module.css";
import  VeganIcon from "../../public/icons/VeganIcon.svg";
import VeggieOpIcon from "../../public/icons/VeggieOpIcon.svg";
import VeganOpIcon  from "../../public/icons/VeganOpIcon.svg";
import EmptyPlate from "../../public/icons/EmptyPlate.svg";

export default async function MealCard({ meal, mealIndex, dayIndex, settings }) {
  //  star rating meal (non-interactive)
  const StaticStars = () => {
    return (
      <div className={styles.starRating}>
        {[...Array(5)].map((_, i) => (
          <Star
            key={i}
            className={`${styles.star} ${
              i < Math.floor(meal?.rating) ? styles.starFilled : styles.starEmpty
            }`}
          />
        ))}
        <span className={styles.ratingCount}>{meal?.rating_amt || 0}</span>
      </div>
    );
  };

  const mealHasShortitle = meal?.dpname == "Robotic Kitchen" || meal?.dpname == "Frische ausgewogene Bowls"  || meal?.dpname == "Eintopf";


  // Render the meal card and popup
  return (
      <div
        key={mealIndex+''+dayIndex}
        id="mealcard"
        data-id={meal?.murmurID}
        className={styles.mealCard}
        style={{ background: meal?.partialFiltered ? "repeating-linear-gradient(45deg, rgba(255,0,0,0.3), rgba(255,0,0,0.3) 10px, transparent 10px, transparent 20px)" : "" }}>

          {meal?.image ? (
            <Image
            priority={mealIndex < 6 && dayIndex === 0}
            loading={mealIndex < 6 && dayIndex === 0 ? "eager" : "lazy"}
            src={meal?.imageUrl}
            alt="dish-image" title={"Meal image"} 
            className={styles.mealImage}
            data-layout={settings?.layout}
            width={302} height={227} />
          ):(
            <div className={styles.emptyPlate}>
              <EmptyPlate />
            </div>
            
          )}


        <p className={styles.mealLocation} id="mealLocation" data-id={meal?.dpartname}>
          {meal?.dpartname}

          {meal?.dpname == "Robotic Kitchen" || meal?.dpname == "Taste the Future" || meal?.dpname == "Frische ausgewogene Bowls" ? <Bot size={20} className={styles.otherIcon} /> : ""}
          {meal?.dpartname == "Salatbüfett" ? <SaladIcon size={20} className={styles.otherIcon} /> : ""}
          {meal?.dpartname == "Eintopf 1" || meal?.dpartname == "Eintopf 2" ? <SoupIcon size={20} className={styles.otherIcon} /> : ""}
          {meal?.dpartname == "Grill" ? <Flame size={20} className={styles.otherIcon} /> : ""}
          {meal?.dpartname == "Abendmensadonotuse" ? <MoonIcon size={20} className={styles.otherIcon} /> : ""}
          {meal?.altType=== 1 ? <VeggieOpIcon className={styles.greenIcon} /> : ""}
          {meal?.altType=== 2 ? <VeganOpIcon className={styles.greenIcon} /> : ""}
          {meal?.altType=== 3 ? <BadgePlusIcon className={styles.otherIcon} /> : ""}
          {meal?.menuekennztext == "V+" ? <VeganIcon className={styles.greenIcon}/> : ""}
        </p>

        {/* Meal details */}
        <div className={styles.mealInfo}>
          <div className={styles.mealContextLabels}></div>
          <h4 className={styles.mealTitle}>{(settings?.shortitle ? (mealHasShortitle ? meal?.titleAlt[0] : meal?.dpname) : meal?.titleReg.flat())}</h4>
          <div className={styles.mealFooter}>
            <span className={styles.mealPrice}>{meal?.price && (meal?.price[parseInt(settings?.pricecat) || 0]+"€") || ''}</span>
            <StaticStars />
          </div>
        </div>
      </div>
  );
}
