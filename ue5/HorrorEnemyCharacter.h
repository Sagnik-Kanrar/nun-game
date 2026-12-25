#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "Animation/AnimInstance.h"
#include "HorrorEnemyCharacter.generated.h"

UENUM(BlueprintType)
enum class EHorrorAIState : uint8
{
    Patrol      UMETA(DisplayName = "Patrol"),
    Investigate UMETA(DisplayName = "Investigate"),
    Chase       UMETA(DisplayName = "Chase"),
    Search      UMETA(DisplayName = "Search"),
    Jumpscare   UMETA(DisplayName = "Jumpscare")
};

UENUM(BlueprintType)
enum class EHorrorCharacterArchetype : uint8
{
    EvilNun     UMETA(DisplayName = "Evil Nun (Sister Agatha)"),
    CursedSanta UMETA(DisplayName = "Cursed Santa"),
    GhostClara  UMETA(DisplayName = "Ghost Girl (Clara)")
};

/**
 * AnimInstance driving BlendSpace locomotion, clamped LookAt head tracking,
 * randomized blinking, and facial snarl/jaw curves on MetaHuman/FBX rigs.
 */
UCLASS(Blueprintable)
class HORRORGAME_API UHorrorEnemyAnimInstance : public UAnimInstance
{
    GENERATED_BODY()

public:
    virtual void NativeUpdateAnimation(float DeltaSeconds) override;

    UPROPERTY(BlueprintReadOnly, Category = "Locomotion")
    float GroundSpeed = 0.0f;

    UPROPERTY(BlueprintReadOnly, Category = "AI")
    EHorrorAIState AIState = EHorrorAIState::Patrol;

    UPROPERTY(BlueprintReadOnly, Category = "HeadTracking")
    FVector HeadLookTarget = FVector::ZeroVector;

    UPROPERTY(BlueprintReadOnly, Category = "HeadTracking")
    float HeadLookAlpha = 0.0f;

    UPROPERTY(BlueprintReadOnly, Category = "Facial")
    float BlinkAlpha = 0.0f;

    UPROPERTY(BlueprintReadOnly, Category = "Facial")
    float JawOpenAlpha = 0.0f;

private:
    float BlinkCooldown = 3.0f;
};

/**
 * AAA Unreal Engine 5 Horror Character supporting MetaHuman face + Chaos Cloth habit/veil.
 */
UCLASS(Blueprintable)
class HORRORGAME_API AHorrorEnemyCharacter : public ACharacter
{
    GENERATED_BODY()

public:
    AHorrorEnemyCharacter();

    virtual void BeginPlay() override;
    virtual void Tick(float DeltaTime) override;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Character")
    EHorrorCharacterArchetype Archetype = EHorrorCharacterArchetype::EvilNun;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "AI")
    EHorrorAIState CurrentState = EHorrorAIState::Patrol;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Movement")
    float PatrolSpeed = 140.0f;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Movement")
    float InvestigateSpeed = 230.0f;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Movement")
    float ChaseSpeed = 420.0f;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "AI")
    float SightRangeFlashlightOn = 1450.0f;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "AI")
    float SightRangeFlashlightOff = 750.0f;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Animation")
    UAnimMontage* JumpscareMontage = nullptr;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Audio")
    USoundBase* AlertStingSound = nullptr;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Audio")
    USoundBase* JumpscareSound = nullptr;

    UFUNCTION(BlueprintCallable, Category = "AI")
    void ReportNoiseEvent(FVector NoiseLocation, float Loudness);

    UFUNCTION(BlueprintCallable, Category = "AI")
    void TriggerJumpscare(AActor* PlayerActor);

    UFUNCTION(BlueprintPure, Category = "AI")
    FVector GetHeadLookTarget() const { return LastKnownPlayerLocation; }

private:
    FVector LastKnownPlayerLocation = FVector::ZeroVector;
    float StateTimer = 0.0f;
};
